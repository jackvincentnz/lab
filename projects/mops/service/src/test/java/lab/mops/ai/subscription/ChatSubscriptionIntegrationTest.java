package lab.mops.ai.subscription;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.WebSocket;
import java.net.http.WebSocketHandshakeException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import lab.libs.identity.testing.JwkSetServer;
import lab.libs.identity.testing.TestTokens;
import lab.mops.ai.application.chat.ChatEventHandler;
import lab.mops.ai.domain.chat.Chat;
import lab.mops.ai.domain.chat.ChatId;
import lab.mops.ai.domain.chat.ChatRepository;
import lab.mops.ai.domain.chat.MessageId;
import lab.test.TestBase;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Exercises the actual Mops HTTP, JDBC, security and graphql-transport-ws stack. */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "server.address=::1",
      "spring.ai.google.genai.api-key=synthetic-test-key",
      "mops.identity.development.enabled=false"
    })
class ChatSubscriptionIntegrationTest extends TestBase {

  private static final JwkSetServer JWK_SET_SERVER = JwkSetServer.start(TestTokens.devJwkSet());

  private static final String CHAT_FIELDS = "messages { status }";

  private static final Duration SILENCE = Duration.ofMillis(200);

  private final HttpClient httpClient =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

  private final ObjectMapper objectMapper = new ObjectMapper();

  private final List<ChatUpdatedStream> chatUpdatedStreams = new ArrayList<>();

  private final List<ChatId> chatIds = new ArrayList<>();

  @LocalServerPort int port;

  @Autowired ChatRepository chatRepository;

  @Autowired PlatformTransactionManager platformTransactionManager;

  // Make each transition deterministic without contacting a model provider.
  @MockitoBean ChatEventHandler chatEventHandler;

  @DynamicPropertySource
  static void jwkSetUri(DynamicPropertyRegistry registry) {
    registry.add("mops.identity.jwk-set-uri", JWK_SET_SERVER::uri);
  }

  @AfterAll
  static void closeJwkSetServer() {
    JWK_SET_SERVER.close();
  }

  @AfterEach
  void closeStreamsAndDeleteChats() {
    chatUpdatedStreams.forEach(ChatUpdatedStream::close);
    chatIds.forEach(chatRepository::deleteById);
  }

  @Test
  void chatUpdated_onSubscribe_sendsPendingReply() throws Exception {
    var chatId = startChat();

    var chat = subscribe(chatId).nextChat();

    assertThat(replyStatus(chat)).isEqualTo("PENDING");
  }

  @Test
  void chatUpdated_replyFails_sendsFailedReply() throws Exception {
    var chatId = startChat();
    var chatUpdatedStream = subscribePastCurrentChat(chatId);

    change(chatId, chat -> chat.failMessage(replyId(chat)));

    assertThat(replyStatus(chatUpdatedStream.nextChat())).isEqualTo("FAILED");
  }

  @Test
  void chatUpdated_changeRolledBack_sendsNothing() throws Exception {
    var chatId = startChat();
    var chatUpdatedStream = subscribePastCurrentChat(chatId);

    new TransactionTemplate(platformTransactionManager)
        .executeWithoutResult(
            transactionStatus -> {
              change(chatId, chat -> chat.completeMessage(replyId(chat), randomString()));
              transactionStatus.setRollbackOnly();
            });

    assertThat(chatUpdatedStream.isSilentFor(SILENCE)).isTrue();
  }

  @Test
  void handshake_withoutToken_isRejected() {
    var webSocketBuilder = httpClient.newWebSocketBuilder();

    var thrown = catchThrowable(() -> handshake(webSocketBuilder));

    assertThat(thrown).hasCauseInstanceOf(WebSocketHandshakeException.class);
  }

  @Test
  void handshake_withInvalidToken_isRejected() {
    var webSocketBuilder =
        httpClient.newWebSocketBuilder().header("Authorization", "Bearer invalid");

    var thrown = catchThrowable(() -> handshake(webSocketBuilder));

    assertThat(thrown).hasCauseInstanceOf(WebSocketHandshakeException.class);
  }

  @Test
  void handshake_withTokenForAnotherAudience_isRejected() {
    var token = TestTokens.forAudience("another-service").mint();
    var webSocketBuilder =
        httpClient.newWebSocketBuilder().header("Authorization", "Bearer " + token);

    var thrown = catchThrowable(() -> handshake(webSocketBuilder));

    assertThat(thrown).hasCauseInstanceOf(WebSocketHandshakeException.class);
  }

  private String startChat() throws Exception {
    var mutation =
        "mutation { startChat(input: {content: \"%s\"}) { chat { id } } }"
            .formatted(randomString());
    var httpRequest =
        HttpRequest.newBuilder(URI.create("http://[::1]:" + port + "/graphql"))
            .header("Content-Type", "application/json")
            .header("Authorization", bearerToken())
            .POST(
                HttpRequest.BodyPublishers.ofString(
                    objectMapper.writeValueAsString(Map.of("query", mutation))))
            .build();

    var httpResponse = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());

    var body = objectMapper.readTree(httpResponse.body());
    assertThat(body.has("errors")).as(httpResponse.body()).isFalse();
    var chatId = body.path("data").path("startChat").path("chat").path("id").asString();
    chatIds.add(ChatId.fromString(chatId));
    return chatId;
  }

  private ChatUpdatedStream subscribePastCurrentChat(String chatId) throws Exception {
    var chatUpdatedStream = subscribe(chatId);

    chatUpdatedStream.nextChat();

    return chatUpdatedStream;
  }

  private ChatUpdatedStream subscribe(String chatId) throws Exception {
    var webSocketBuilder = httpClient.newWebSocketBuilder().header("Authorization", bearerToken());

    var chatUpdatedStream =
        ChatUpdatedStream.open(webSocketBuilder, webSocketUri(), chatId, CHAT_FIELDS);

    chatUpdatedStreams.add(chatUpdatedStream);
    return chatUpdatedStream;
  }

  private String bearerToken() {
    return "Bearer " + TestTokens.forAudience("mops").mint();
  }

  private void handshake(WebSocket.Builder webSocketBuilder) {
    webSocketBuilder
        .subprotocols("graphql-transport-ws")
        .buildAsync(webSocketUri(), new WebSocket.Listener() {})
        .join();
  }

  private URI webSocketUri() {
    return URI.create("ws://[::1]:" + port + "/graphql");
  }

  private void change(String chatId, Consumer<Chat> change) {
    var chat = chatRepository.getById(ChatId.fromString(chatId));

    change.accept(chat);

    chatRepository.save(chat);
  }

  private MessageId replyId(Chat chat) {
    return chat.getMessages().get(1).getId();
  }

  private String replyStatus(JsonNode chat) {
    return chat.path("messages").get(1).path("status").asString();
  }
}
