package lab.mops.ai.subscription;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.WebSocket;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** A graphql-transport-ws client subscribed to the updates of one chat. */
final class ChatUpdatedStream implements WebSocket.Listener, AutoCloseable {

  private static final Duration TIMEOUT = Duration.ofSeconds(5);

  private final ObjectMapper objectMapper = new ObjectMapper();
  private final BlockingQueue<String> frames = new LinkedBlockingQueue<>();
  private final StringBuilder text = new StringBuilder();
  private WebSocket webSocket;

  static ChatUpdatedStream open(
      WebSocket.Builder webSocketBuilder, URI uri, String chatId, String fields) throws Exception {
    var chatUpdatedStream = new ChatUpdatedStream();
    chatUpdatedStream.webSocket =
        webSocketBuilder
            .subprotocols("graphql-transport-ws")
            .buildAsync(uri, chatUpdatedStream)
            .get(TIMEOUT.toSeconds(), TimeUnit.SECONDS);

    chatUpdatedStream.send(Map.of("type", "connection_init"));
    assertThat(chatUpdatedStream.nextFrame().path("type").asString()).isEqualTo("connection_ack");

    var query = "subscription { chatUpdated(id: \"%s\") { %s } }".formatted(chatId, fields);
    chatUpdatedStream.send(
        Map.of("id", "chat", "type", "subscribe", "payload", Map.of("query", query)));

    return chatUpdatedStream;
  }

  JsonNode nextChat() throws InterruptedException {
    var frame = nextFrame();

    assertThat(frame.path("type").asString()).as(frame.toString()).isEqualTo("next");
    assertThat(frame.path("payload").has("errors")).as(frame.toString()).isFalse();

    return frame.path("payload").path("data").path("chatUpdated");
  }

  boolean isSilentFor(Duration duration) throws InterruptedException {
    return frames.poll(duration.toMillis(), TimeUnit.MILLISECONDS) == null;
  }

  @Override
  public void onOpen(WebSocket webSocket) {
    webSocket.request(1);
  }

  @Override
  public CompletionStage<?> onText(WebSocket webSocket, CharSequence data, boolean last) {
    text.append(data);
    if (last) {
      frames.add(text.toString());
      text.setLength(0);
    }

    webSocket.request(1);
    return null;
  }

  @Override
  public void close() {
    webSocket.sendClose(WebSocket.NORMAL_CLOSURE, "done").join();
  }

  private void send(Map<String, Object> message) {
    webSocket.sendText(objectMapper.writeValueAsString(message), true).join();
  }

  private JsonNode nextFrame() throws InterruptedException {
    var frame = frames.poll(TIMEOUT.toMillis(), TimeUnit.MILLISECONDS);

    assertThat(frame).as("WebSocket frame").isNotNull();

    return objectMapper.readTree(frame);
  }
}
