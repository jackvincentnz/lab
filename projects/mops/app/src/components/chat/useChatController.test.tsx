import type { PropsWithChildren } from "react";
import {
  ApolloClient,
  ApolloLink,
  InMemoryCache,
  Observable,
  type Operation,
  type FetchResult,
} from "@apollo/client";
import { ApolloProvider } from "@apollo/client/react";
import { act, describe, expect, renderHook, test, waitFor } from "../../test";
import { useChatController } from "./useChatController";

describe("useChatController", () => {
  test("starts a new chat with the trimmed input", async () => {
    const { apollo, result } = renderChatController();
    act(() => result.current.setInput("  hello  "));

    await act(() => result.current.sendMessage());

    expect(result.current.currentChatId).toBe("chat-1");
    expect(result.current.input).toBe("");
    expect(apollo.operations[0].variables).toEqual({
      input: { content: "hello" },
    });
  });

  test("subscribes to the chat it starts", async () => {
    const { apollo, result } = renderChatController();
    act(() => result.current.setInput("hello"));

    await act(() => result.current.sendMessage());

    await waitFor(() => expect(apollo.subscriptions.has("chat-1")).toBe(true));
    expect(apollo.operations.map((op) => op.operationName)).toEqual([
      "StartChat",
      "ChatUpdated",
    ]);
  });

  test("shows the reply that the subscription sends", async () => {
    const { apollo, result } = await renderSelectedChat();

    act(() => apollo.emit("chat-1", "COMPLETED", "reply"));

    expect(result.current.messages[0].status).toBe("COMPLETED");
    expect(result.current.messages[0].content).toBe("reply");
  });

  test("adds a user message to the selected chat", async () => {
    const { apollo, result } = await renderSelectedChat();
    act(() => result.current.setInput("next"));

    await act(() => result.current.sendMessage());

    expect(apollo.operations.slice(1)).toMatchObject([
      {
        operationName: "AddUserMessage",
        variables: { input: { chatId: "chat-1", content: "next" } },
      },
    ]);
  });

  test("saves an edited message with the trimmed content", async () => {
    const { apollo, result } = await renderSelectedChat();

    const saved = await act(() =>
      result.current.handleSaveEdit("user-1", " Updated "),
    );

    expect(saved).toBe(true);
    expect(apollo.operations.slice(1)).toMatchObject([
      {
        operationName: "EditUserMessage",
        variables: {
          input: { chatId: "chat-1", messageId: "user-1", content: "Updated" },
        },
      },
    ]);
  });

  test("retries an assistant message", async () => {
    const { apollo, result } = await renderSelectedChat();

    await act(() => result.current.handleRetryMessage("assistant-1"));

    expect(apollo.operations.slice(1)).toMatchObject([
      {
        operationName: "RetryAssistantMessage",
        variables: { input: { chatId: "chat-1", messageId: "assistant-1" } },
      },
    ]);
  });

  test("keeps the subscription's chat when a mutation responds", async () => {
    const { apollo, result } = await renderSelectedChat();
    act(() => apollo.emit("chat-1", "COMPLETED", "current"));
    act(() => result.current.setInput("next"));

    await act(() => result.current.sendMessage());

    expect(result.current.messages[0].content).toBe("current");
  });

  test("drops the subscription when another chat is selected", async () => {
    const { apollo, result } = await renderSelectedChat();
    act(() => apollo.emit("chat-1", "COMPLETED"));

    act(() => result.current.handleSelectChat("chat-2"));

    await waitFor(() => expect(apollo.subscriptions.has("chat-2")).toBe(true));
    expect(apollo.disposed).toContain("chat-1");
    expect(result.current.messages).toEqual([]);
  });

  test("drops the subscription when a new chat is started", async () => {
    const { apollo, result } = await renderSelectedChat();
    act(() => apollo.emit("chat-1", "COMPLETED"));

    act(() => result.current.handleNewChat());

    await waitFor(() => expect(apollo.disposed).toContain("chat-1"));
    expect(result.current.messages).toEqual([]);
  });
});

async function renderSelectedChat() {
  const rendered = renderChatController();

  act(() => rendered.result.current.handleSelectChat("chat-1"));
  await waitFor(() =>
    expect(rendered.apollo.subscriptions.has("chat-1")).toBe(true),
  );

  return rendered;
}

function renderChatController() {
  const apollo = setupApollo();

  const rendered = renderHook(() => useChatController(), {
    wrapper: apollo.wrapper,
  });

  return { apollo, ...rendered };
}

function setupApollo() {
  const operations: Operation[] = [];
  const subscriptions = new Map<
    string,
    { next: (data: FetchResult) => void }
  >();
  const disposed: string[] = [];
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      (operation) =>
        new Observable((observer) => {
          operations.push(operation);
          if (operation.operationName === "ChatUpdated") {
            const id = operation.variables["id"] as string;
            subscriptions.set(id, observer);
            return () => {
              subscriptions.delete(id);
              disposed.push(id);
            };
          }
          const fields: Record<string, string> = {
            StartChat: "startChat",
            AddUserMessage: "addUserMessage",
            EditUserMessage: "editUserMessage",
            RetryAssistantMessage: "retryAssistantMessage",
          };
          const field = fields[operation.operationName ?? ""];
          if (!field) throw new Error("Unexpected GraphQL operation");
          observer.next({
            data: {
              [field]: {
                success: true,
                code: 200,
                message: "ok",
                chat: snapshot("chat-1", "PENDING"),
              },
            },
          });
          observer.complete();
          return undefined;
        }),
    ),
  });
  const wrapper = ({ children }: PropsWithChildren) => (
    <ApolloProvider client={client}>{children}</ApolloProvider>
  );
  return {
    wrapper,
    operations,
    subscriptions,
    disposed,
    emit(id: string, status: string, content = "done") {
      subscriptions
        .get(id)
        ?.next({ data: { chatUpdated: snapshot(id, status, content) } });
    },
  };
}

function snapshot(id: string, status: string, content = "") {
  return {
    __typename: "Chat",
    id,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    messages: [
      {
        __typename: "ChatMessage",
        id: `${id}-assistant`,
        type: "ASSISTANT",
        status,
        content,
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
        toolCalls: [],
      },
    ],
  };
}
