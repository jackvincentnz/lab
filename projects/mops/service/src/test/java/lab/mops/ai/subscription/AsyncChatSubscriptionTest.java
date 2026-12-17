package lab.mops.ai.subscription;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import lab.mops.ai.application.chat.ToolProvider;
import lab.mops.ai.application.chat.completions.AssistantMessage;
import lab.mops.ai.application.chat.completions.CompletionService;
import lab.mops.ai.domain.chat.ChatId;
import lab.mops.ai.domain.chat.ChatRepository;
import lab.test.TestBase;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.ObjectMapper;

/** Runs the real async completion handler and replaces only the model. */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "server.address=::1",
      "spring.ai.google.genai.api-key=synthetic-test-key",
      "mops.identity.development.enabled=true"
    })
class AsyncChatSubscriptionTest extends TestBase {

  private final HttpClient httpClient = HttpClient.newHttpClient();

  private final ObjectMapper objectMapper = new ObjectMapper();

  private final CountDownLatch replyRequested = new CountDownLatch(1);

  private final CountDownLatch replyReleased = new CountDownLatch(1);

  private final List<ChatUpdatedStream> chatUpdatedStreams = new ArrayList<>();

  private final List<ChatId> chatIds = new ArrayList<>();

  @LocalServerPort int port;

  @Autowired ChatRepository chatRepository;

  @MockitoBean(name = "springChatClient", extraInterfaces = ToolProvider.class)
  CompletionService completionService;

  @AfterEach
  void releaseReplyCloseStreamsAndDeleteChats() {
    replyReleased.countDown();
    chatUpdatedStreams.forEach(ChatUpdatedStream::close);
    chatIds.forEach(chatRepository::deleteById);
  }

  @Test
  void chatUpdated_replyCompletesAfterSubscribing_sendsCompletedReply() throws Exception {
    var content = randomString();
    holdReplyUntilReleased(content);
    var chatId = startChatAwaitingReply();
    var chatUpdatedStream = subscribe(chatId);
    var pendingReply = chatUpdatedStream.nextChat().path("messages").get(1);

    replyReleased.countDown();

    var completedReply = chatUpdatedStream.nextChat().path("messages").get(1);
    assertThat(pendingReply.path("status").asString()).isEqualTo("PENDING");
    assertThat(completedReply.path("status").asString()).isEqualTo("COMPLETED");
    assertThat(completedReply.path("content").asString()).isEqualTo(content);
  }

  private void holdReplyUntilReleased(String content) {
    when(((ToolProvider) completionService).getTools()).thenReturn(List.of());
    when(completionService.getResponse(anyList()))
        .thenAnswer(
            ignored -> {
              replyRequested.countDown();
              assertThat(replyReleased.await(5, TimeUnit.SECONDS)).isTrue();
              return AssistantMessage.of(content);
            });
  }

  private String startChatAwaitingReply() throws Exception {
    var mutation =
        "mutation { startChat(input: {content: \"%s\"}) { chat { id } } }"
            .formatted(randomString());
    var httpRequest =
        HttpRequest.newBuilder(URI.create("http://[::1]:" + port + "/graphql"))
            .header("Content-Type", "application/json")
            .POST(
                HttpRequest.BodyPublishers.ofString(
                    objectMapper.writeValueAsString(Map.of("query", mutation))))
            .build();

    var httpResponse = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());

    var body = objectMapper.readTree(httpResponse.body());
    assertThat(body.has("errors")).as(httpResponse.body()).isFalse();
    var chatId = body.path("data").path("startChat").path("chat").path("id").asString();
    chatIds.add(ChatId.fromString(chatId));

    assertThat(replyRequested.await(5, TimeUnit.SECONDS)).isTrue();
    return chatId;
  }

  private ChatUpdatedStream subscribe(String chatId) throws Exception {
    var chatUpdatedStream =
        ChatUpdatedStream.open(
            httpClient.newWebSocketBuilder(),
            URI.create("ws://[::1]:" + port + "/graphql"),
            chatId,
            "messages { status content }");

    chatUpdatedStreams.add(chatUpdatedStream);
    return chatUpdatedStream;
  }
}
