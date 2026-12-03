import type { PropsWithChildren } from "react";
import type { QueryClient } from "@tanstack/react-query";
import {
  createTRPCClient,
  TRPCClientError,
  type OperationResultEnvelope,
  type TRPCLink,
} from "@trpc/client";
import { TRPCError } from "@trpc/server";
import { observable, type Observer } from "@trpc/server/observable";
import { TRPC_ERROR_CODES_BY_KEY } from "@trpc/server/rpc";
import { vi, type Mock } from "@lab/test-utils";
import type { SlateRouter } from "../../../service/src/router.js";
import {
  createQueryClient,
  type SlateClient,
  type AddItemInput,
  type DeleteItemInput,
  type Item,
  type ItemChange,
  type RelateItemsInput,
  type UnrelateItemsInput,
  type ListRelatedItemsInput,
  type ListItemChangesInput,
  type ListItemsInput,
  type MoveItemInput,
  type RestoreItemInput,
  type UpdateItemInput,
} from "../api";
import { SlateProvider } from "../SlateProvider";

export interface FakeSlateApi {
  listItems: Mock<(input?: ListItemsInput) => Promise<Item[]>>;
  addItem: Mock<(input: AddItemInput) => Promise<Item>>;
  updateItem: Mock<(input: UpdateItemInput) => Promise<Item>>;
  moveItem: Mock<(input: MoveItemInput) => Promise<Item>>;
  deleteItem: Mock<(input: DeleteItemInput) => Promise<Item>>;
  restoreItem: Mock<(input: RestoreItemInput) => Promise<Item>>;
  relateItems: Mock<(input: RelateItemsInput) => Promise<Item>>;
  unrelateItems: Mock<(input: UnrelateItemsInput) => Promise<Item>>;
  listRelatedItems: Mock<(input: ListRelatedItemsInput) => Promise<Item[]>>;
  listItemChanges: Mock<(input: ListItemChangesInput) => Promise<ItemChange[]>>;
  listChanged: FakeSubscription;
}

type SubscriptionObserver = Observer<
  OperationResultEnvelope<unknown, TRPCClientError<SlateRouter>>,
  TRPCClientError<SlateRouter>
>;

export class FakeSubscription {
  readonly #observers = new Set<SubscriptionObserver>();

  add(observer: SubscriptionObserver): () => void {
    this.#observers.add(observer);
    return () => this.#observers.delete(observer);
  }

  connect() {
    for (const observer of this.#observers) {
      observer.next({ result: { type: "started" } });
    }
  }

  change() {
    for (const observer of this.#observers) {
      observer.next({ result: { type: "data", data: null } });
    }
  }
}

export function fakeSlateApi(items: Item[] = []): FakeSlateApi {
  return {
    listItems: vi.fn<FakeSlateApi["listItems"]>().mockResolvedValue(items),
    addItem: vi.fn<FakeSlateApi["addItem"]>(),
    updateItem: vi.fn<FakeSlateApi["updateItem"]>(),
    moveItem: vi.fn<FakeSlateApi["moveItem"]>(),
    deleteItem: vi.fn<FakeSlateApi["deleteItem"]>(),
    restoreItem: vi.fn<FakeSlateApi["restoreItem"]>(),
    relateItems: vi.fn<FakeSlateApi["relateItems"]>(),
    unrelateItems: vi.fn<FakeSlateApi["unrelateItems"]>(),
    listRelatedItems: vi
      .fn<FakeSlateApi["listRelatedItems"]>()
      .mockResolvedValue([]),
    listItemChanges: vi
      .fn<FakeSlateApi["listItemChanges"]>()
      .mockResolvedValue([]),
    listChanged: new FakeSubscription(),
  };
}

// Answers each call from the fake rather than over HTTP, so tests run the real client and cache.
function fakeLink(api: FakeSlateApi): TRPCLink<SlateRouter> {
  return () =>
    ({ op }) =>
      op.type === "subscription"
        ? observable((observer) => api.listChanged.add(observer))
        : observable((observer) => {
            const procedure = api[op.path as keyof FakeSlateApi] as (
              input: unknown,
            ) => Promise<unknown>;
            procedure(op.input).then(
              (data) => {
                observer.next({ result: { type: "data", data } });
                observer.complete();
              },
              (error: unknown) => observer.error(clientError(error)),
            );
          });
}

// The service sends a TRPCError's code to the client in its error data.
function clientError(error: unknown) {
  if (error instanceof TRPCError) {
    return TRPCClientError.from({
      error: {
        code: TRPC_ERROR_CODES_BY_KEY[error.code],
        message: error.message,
        data: { code: error.code },
      },
    });
  }
  return TRPCClientError.from(error as Error);
}

interface FakeSlateClients {
  client: SlateClient;
  queryClient: QueryClient;
}

export function fakeSlateClients(api: FakeSlateApi): FakeSlateClients {
  const client = createTRPCClient<SlateRouter>({ links: [fakeLink(api)] });
  const queryClient = createQueryClient();
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({
    ...defaults,
    queries: { ...defaults.queries, retry: false },
  });
  return { client, queryClient };
}

export function withSlateApi(api: FakeSlateApi) {
  const { client, queryClient } = fakeSlateClients(api);

  return function SlateApiWrapper({ children }: PropsWithChildren) {
    return (
      <SlateProvider client={client} queryClient={queryClient}>
        {children}
      </SlateProvider>
    );
  };
}

let itemCount = 0;

export function item(fields: Partial<Item> = {}): Item {
  itemCount += 1;
  return {
    id: crypto.randomUUID(),
    name: `Item ${itemCount}`,
    description: "",
    sources: [],
    status: "todo",
    rank: `a${itemCount}`,
    createdAt: "2026-11-22T09:00:00.000Z",
    updatedAt: "2026-11-22T09:00:00.000Z",
    doneAt: null,
    dueDate: null,
    ...fields,
  };
}
