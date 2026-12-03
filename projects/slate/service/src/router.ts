import { on } from "node:events";
import { type AnyProcedure, initTRPC, TRPCError } from "@trpc/server";
import { type ListChanges } from "./changes.js";
import { ItemChangedError, SourceChangeError } from "./item.js";
import { webItem } from "./links.js";
import { operations, type Store, type WebOperationName } from "./operations.js";

export interface Context {
  store: Store;
  changes: ListChanges;
  /** The user's home folder, which a reference's path can start with as ~. */
  home: string;
}

export const keepAlive = { pingMs: 5_000, reconnectAfterInactivityMs: 15_000 };

// After the machine sleeps, a connection can stay open with neither end noticing that it is dead, so the page reconnects when the pings stop.
const t = initTRPC.context<Context>().create({
  sse: {
    ping: { enabled: true, intervalMs: keepAlive.pingMs },
    client: {
      reconnectAfterInactivityMs: keepAlive.reconnectAfterInactivityMs,
    },
  },
});

const domainErrors = t.middleware(async ({ next }) => {
  const result = await next();
  if (!result.ok) {
    const { cause } = result.error;
    if (cause instanceof ItemChangedError) {
      throw new TRPCError({ code: "CONFLICT", message: cause.message, cause });
    }
    if (cause instanceof SourceChangeError) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: cause.message,
        cause,
      });
    }
  }
  return result;
});

const itemProcedure = t.procedure.use(domainErrors);

const {
  listItems,
  addItem,
  updateItem,
  moveItem,
  deleteItem,
  restoreItem,
  listItemChanges,
  relateItems,
  unrelateItems,
  listRelatedItems,
} = operations;

const operationProcedures = {
  listItems: itemProcedure
    .input(listItems.input.optional())
    .query(({ ctx, input }) =>
      listItems.run(ctx.store, input).map((item) => webItem(item, ctx.home)),
    ),
  addItem: itemProcedure
    .input(addItem.input)
    .mutation(({ ctx, input }) =>
      webItem(addItem.run(ctx.store, input), ctx.home),
    ),
  updateItem: itemProcedure
    .input(updateItem.input)
    .mutation(({ ctx, input }) =>
      webItem(found(updateItem.run(ctx.store, input)), ctx.home),
    ),
  moveItem: itemProcedure
    .input(moveItem.input)
    .mutation(({ ctx, input }) =>
      webItem(found(moveItem.run(ctx.store, input)), ctx.home),
    ),
  deleteItem: itemProcedure
    .input(deleteItem.input)
    .mutation(({ ctx, input }) =>
      webItem(found(deleteItem.run(ctx.store, input)), ctx.home),
    ),
  restoreItem: itemProcedure
    .input(restoreItem.input)
    .mutation(({ ctx, input }) =>
      webItem(found(restoreItem.run(ctx.store, input)), ctx.home),
    ),
  listItemChanges: itemProcedure
    .input(listItemChanges.input)
    .query(({ ctx, input }) => found(listItemChanges.run(ctx.store, input))),
  relateItems: itemProcedure
    .input(relateItems.input)
    .mutation(({ ctx, input }) =>
      webItem(found(relateItems.run(ctx.store, input)), ctx.home),
    ),
  unrelateItems: itemProcedure
    .input(unrelateItems.input)
    .mutation(({ ctx, input }) =>
      webItem(found(unrelateItems.run(ctx.store, input)), ctx.home),
    ),
  listRelatedItems: itemProcedure
    .input(listRelatedItems.input)
    .query(({ ctx, input }) =>
      found(listRelatedItems.run(ctx.store, input)).map((item) =>
        webItem(item, ctx.home),
      ),
    ),
} satisfies Record<WebOperationName, AnyProcedure>;

export const slateRouter = t.router({
  ...operationProcedures,
  listChanged: t.procedure.subscription(async function* ({ ctx, signal }) {
    const changes = on(ctx.changes, "change", { signal });
    try {
      while (!(await changes.next()).done) {
        yield null;
      }
    } finally {
      await changes.return?.();
    }
  }),
});

export type SlateRouter = typeof slateRouter;

function found<T>(result: T | undefined): T {
  if (result === undefined) {
    throw new TRPCError({ code: "NOT_FOUND", message: "No such item" });
  }
  return result;
}
