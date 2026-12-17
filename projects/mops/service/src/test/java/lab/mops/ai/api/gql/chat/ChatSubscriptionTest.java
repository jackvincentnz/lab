package lab.mops.ai.api.gql.chat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.List;
import lab.libs.ddd.domain.NotFoundException;
import lab.mops.ai.application.chat.ChatQueryService;
import lab.mops.ai.domain.chat.Chat;
import lab.mops.ai.domain.chat.ChatChangedEvent;
import lab.mops.ai.domain.chat.ChatId;
import lab.mops.ai.domain.chat.ChatMessageCompletedEvent;
import lab.mops.ai.domain.chat.MessageId;
import lab.test.TestBase;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.reactivestreams.Subscription;
import reactor.core.publisher.BaseSubscriber;

@ExtendWith(MockitoExtension.class)
class ChatSubscriptionTest extends TestBase {

  @Mock ChatQueryService chatQueryService;

  @Mock ChatMapper chatMapper;

  @InjectMocks ChatSubscription chatSubscription;

  @Test
  void chatUpdated_onSubscribe_sendsCurrentChat() {
    var chat = Chat.start(randomString());
    var current = snapshot();
    when(chatQueryService.getById(chat.getId())).thenReturn(chat);
    when(chatMapper.map(chat)).thenReturn(current);
    var received = new ArrayList<lab.mops.api.gql.types.Chat>();

    chatSubscription.chatUpdated(chat.getId().toString()).subscribe(received::add);

    assertThat(received).containsExactly(current);
  }

  @Test
  void chatUpdated_chatChanges_sendsUpdatedChat() {
    var chat = Chat.start(randomString());
    var current = snapshot();
    var updated = snapshot();
    when(chatQueryService.getById(chat.getId())).thenReturn(chat);
    when(chatMapper.map(chat)).thenReturn(current, updated);
    var received = new ArrayList<lab.mops.api.gql.types.Chat>();
    chatSubscription.chatUpdated(chat.getId().toString()).subscribe(received::add);

    chatSubscription.onChatChanged(changeTo(chat.getId()));

    assertThat(received).containsExactly(current, updated);
  }

  @Test
  void chatUpdated_anotherChatChanges_sendsNothing() {
    var chat = Chat.start(randomString());
    var current = snapshot();
    when(chatQueryService.getById(chat.getId())).thenReturn(chat);
    when(chatMapper.map(chat)).thenReturn(current);
    var received = new ArrayList<lab.mops.api.gql.types.Chat>();
    chatSubscription.chatUpdated(chat.getId().toString()).subscribe(received::add);

    chatSubscription.onChatChanged(changeTo(ChatId.create()));

    assertThat(received).containsExactly(current);
  }

  @Test
  void chatUpdated_changeAfterDisposal_readsNoSnapshot() {
    var chat = Chat.start(randomString());
    when(chatQueryService.getById(chat.getId())).thenReturn(chat);
    when(chatMapper.map(chat)).thenReturn(snapshot());
    chatSubscription.chatUpdated(chat.getId().toString()).subscribe().dispose();

    chatSubscription.onChatChanged(changeTo(chat.getId()));

    verify(chatQueryService).getById(chat.getId());
  }

  @Test
  void chatUpdated_slowSubscriber_receivesOnlyLatestChat() {
    var chat = Chat.start(randomString());
    var latest = snapshot();
    when(chatQueryService.getById(chat.getId())).thenReturn(chat);
    when(chatMapper.map(chat)).thenReturn(snapshot(), latest);
    var received = new ArrayList<lab.mops.api.gql.types.Chat>();
    var slowSubscriber = subscriberWithoutDemand(received);
    chatSubscription.chatUpdated(chat.getId().toString()).subscribe(slowSubscriber);
    chatSubscription.onChatChanged(changeTo(chat.getId()));

    slowSubscriber.request(1);

    assertThat(received).containsExactly(latest);
  }

  @Test
  void chatUpdated_twoSubscribers_bothReceiveUpdatedChat() {
    var chat = Chat.start(randomString());
    var current = snapshot();
    var updated = snapshot();
    when(chatQueryService.getById(chat.getId())).thenReturn(chat);
    when(chatMapper.map(chat)).thenReturn(current, current, updated);
    var first = new ArrayList<lab.mops.api.gql.types.Chat>();
    var second = new ArrayList<lab.mops.api.gql.types.Chat>();
    chatSubscription.chatUpdated(chat.getId().toString()).subscribe(first::add);
    chatSubscription.chatUpdated(chat.getId().toString()).subscribe(second::add);

    chatSubscription.onChatChanged(changeTo(chat.getId()));

    assertThat(first).containsExactly(current, updated);
    assertThat(second).containsExactly(current, updated);
  }

  @Test
  void chatUpdated_missingChat_signalsError() {
    var chatId = ChatId.create();
    var missingChat = new NotFoundException(chatId);
    when(chatQueryService.getById(chatId)).thenThrow(missingChat);
    var errors = new ArrayList<Throwable>();

    chatSubscription.chatUpdated(chatId.toString()).subscribe(ignored -> {}, errors::add);

    assertThat(errors).containsExactly(missingChat);
  }

  @Test
  void chatUpdated_changeAfterMissingChat_readsNoSnapshot() {
    var chatId = ChatId.create();
    when(chatQueryService.getById(chatId)).thenThrow(new NotFoundException(chatId));
    chatSubscription.chatUpdated(chatId.toString()).subscribe(ignored -> {}, ignored -> {});

    chatSubscription.onChatChanged(changeTo(chatId));

    verify(chatQueryService).getById(chatId);
  }

  private lab.mops.api.gql.types.Chat snapshot() {
    return lab.mops.api.gql.types.Chat.newBuilder().id(randomId()).build();
  }

  private ChatChangedEvent changeTo(ChatId chatId) {
    return new ChatMessageCompletedEvent(chatId, MessageId.create(), randomString());
  }

  private BaseSubscriber<lab.mops.api.gql.types.Chat> subscriberWithoutDemand(
      List<lab.mops.api.gql.types.Chat> received) {
    return new BaseSubscriber<>() {
      @Override
      protected void hookOnSubscribe(Subscription subscription) {}

      @Override
      protected void hookOnNext(lab.mops.api.gql.types.Chat chat) {
        received.add(chat);
      }
    };
  }
}
