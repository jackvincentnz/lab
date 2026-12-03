import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { ListChanges } from "./changes.js";
import {
  type Item,
  ItemChangedError,
  type ItemSource,
  SourceChangeError,
} from "./item.js";
import { type Store } from "./operations.js";
import { slateRouter } from "./router.js";

let store: { [K in keyof Store]: Mock<Store[K]> };
let changes: ListChanges;
let caller: ReturnType<typeof slateRouter.createCaller>;
const home = "/Users/example";

beforeEach(() => {
  store = {
    list: vi.fn(),
    add: vi.fn(),
    update: vi.fn(),
    move: vi.fn(),
    delete: vi.fn(),
    restore: vi.fn(),
    get: vi.fn(),
    changes: vi.fn(),
    relate: vi.fn(),
    unrelate: vi.fn(),
    related: vi.fn(),
  };
  changes = new ListChanges();
  caller = slateRouter.createCaller({ store, changes, home });
});

function anItem(): Item {
  return {
    id: crypto.randomUUID(),
    name: "Write the plan",
    description: "",
    sources: [],
    status: "todo",
    rank: "a0",
    createdAt: "2026-11-22T09:00:00.000Z",
    updatedAt: "2026-11-22T09:00:00.000Z",
    doneAt: null,
    dueDate: null,
  };
}

function aReference(text: string): ItemSource {
  return { id: crypto.randomUUID(), kind: "reference", text, label: "Notes" };
}

describe("slateRouter", () => {
  it("lists the store's items", async () => {
    const items = [anItem(), anItem()];
    store.list.mockReturnValue(items);

    const listed = await caller.listItems();

    expect(listed).toEqual(items);
  });

  it.each([
    [
      "~/notes/daily/2026-11-27.md#Follow-ups",
      "obsidian://open?path=%2FUsers%2Fexample%2Fnotes%2Fdaily%2F2026-11-27.md%23Follow-ups",
    ],
    [
      "/Users/example/notes/TODO.md:12",
      "obsidian://open?path=%2FUsers%2Fexample%2Fnotes%2FTODO.md",
    ],
    [
      "~/notes/TODO.md:12-20",
      "obsidian://open?path=%2FUsers%2Fexample%2Fnotes%2FTODO.md",
    ],
    [
      "~/notes/plan.md#Q1/Q2 goals",
      "obsidian://open?path=%2FUsers%2Fexample%2Fnotes%2Fplan.md%23Q1%2FQ2%20goals",
    ],
    [
      "/notes/plan.md:12#Related.md",
      "obsidian://open?path=%2Fnotes%2Fplan.md%23Related.md",
    ],
    [
      "/notes/C#/plan.md#Next",
      "obsidian://open?path=%2Fnotes%2FC%23%2Fplan.md%23Next",
    ],
    [
      "~/My Notes/plan.md",
      "obsidian://open?path=%2FUsers%2Fexample%2FMy%20Notes%2Fplan.md",
    ],
  ])("opens the Markdown file %s in Obsidian", async (text, openUrl) => {
    const item = { ...anItem(), sources: [aReference(text)] };
    store.list.mockReturnValue([item]);

    const [listed] = await caller.listItems();

    expect(listed?.sources).toEqual([{ ...item.sources[0], openUrl }]);
  });

  it.each([
    "claude://claude.ai/epitaxy/local_1",
    "obsidian://open?vault=notes&file=daily%2F2026-11-27",
  ])("opens the reference %s as given", async (text) => {
    store.list.mockReturnValue([{ ...anItem(), sources: [aReference(text)] }]);

    const [listed] = await caller.listItems();

    expect(listed?.sources[0]).toMatchObject({ openUrl: text });
  });

  it.each([
    "notes/TODO.md:12",
    "~/notes/TODO.txt",
    "obsidian://new?vault=notes&file=Inbox",
    "Standup",
    "/notes/\uD800.md",
  ])("opens no link for the reference %s", async (text) => {
    store.list.mockReturnValue([{ ...anItem(), sources: [aReference(text)] }]);

    const [listed] = await caller.listItems();

    expect(listed?.sources[0]).toMatchObject({ openUrl: null });
  });

  it("returns a changed item with the links that open its references", async () => {
    const item = {
      ...anItem(),
      sources: [aReference("~/notes/TODO.md")],
    };
    store.update.mockReturnValue(item);

    const updated = await caller.updateItem({
      id: item.id,
      name: "Plan",
      updatedAt: item.updatedAt,
    });

    expect(updated.sources[0]).toMatchObject({
      openUrl: "obsidian://open?path=%2FUsers%2Fexample%2Fnotes%2FTODO.md",
    });
  });

  it("lists every item that matches the given query", async () => {
    const items = [anItem()];
    store.list.mockReturnValue(items);

    const listed = await caller.listItems({
      statuses: ["done"],
      doneTodayOnly: false,
      deleted: true,
      source: "https://example.com/pull/1",
      search: "plan",
      orderBy: "status",
    });

    expect(store.list).toHaveBeenCalledWith({
      statuses: ["done"],
      doneTodayOnly: false,
      deleted: true,
      source: "https://example.com/pull/1",
      search: "plan",
      orderBy: "status",
    });
    expect(listed).toEqual(items);
  });

  it("adds an item with its trimmed name", async () => {
    const item = anItem();
    store.add.mockReturnValue(item);

    const added = await caller.addItem({ name: "  Write the plan " });

    expect(store.add).toHaveBeenCalledWith("Write the plan", "", [], null);
    expect(added).toEqual(item);
  });

  it("rejects invalid input before reaching the store", async () => {
    const adding = caller.addItem({ name: "" });

    await expect(adding).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(store.add).not.toHaveBeenCalled();
  });

  it("returns the updated item", async () => {
    const item = anItem();
    store.update.mockReturnValue(item);

    const updated = await caller.updateItem({
      id: item.id,
      status: "done",
      updatedAt: item.updatedAt,
    });

    expect(updated).toEqual(item);
  });

  it("reports a conflict when the item changed since it was read", async () => {
    const item = anItem();
    store.update.mockImplementation(() => {
      throw new ItemChangedError(item.id);
    });

    const updating = caller.updateItem({
      id: item.id,
      status: "done",
      updatedAt: item.updatedAt,
    });

    await expect(updating).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects replacing a source the item does not have", async () => {
    const item = anItem();
    store.update.mockImplementation(() => {
      throw new SourceChangeError("The item has no source with that id");
    });

    const updating = caller.updateItem({
      id: item.id,
      replaceSource: {
        id: crypto.randomUUID(),
        to: { kind: "reference", text: "notes/plan.md", label: "Plan" },
      },
      updatedAt: item.updatedAt,
    });

    await expect(updating).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("reports any other store failure as an internal error", async () => {
    const failure = new Error("The database is locked");
    store.update.mockImplementation(() => {
      throw failure;
    });

    const updating = caller.updateItem({
      id: crypto.randomUUID(),
      status: "done",
      updatedAt: "2026-11-22T09:00:00.000Z",
    });

    await expect(updating).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      cause: failure,
    });
  });

  it("reports an unknown item on update", async () => {
    const updating = caller.updateItem({
      id: crypto.randomUUID(),
      status: "done",
      updatedAt: "2026-11-22T09:00:00.000Z",
    });

    await expect(updating).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("returns the moved item", async () => {
    const item = anItem();
    store.move.mockReturnValue(item);

    const moved = await caller.moveItem({
      id: item.id,
      neighbourId: crypto.randomUUID(),
      position: "after",
    });

    expect(moved).toEqual(item);
  });

  it("reports an unknown item on move", async () => {
    const moving = caller.moveItem({
      id: crypto.randomUUID(),
      neighbourId: crypto.randomUUID(),
      position: "before",
    });

    await expect(moving).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("returns the deleted item", async () => {
    const item = anItem();
    store.delete.mockReturnValue(item);

    const deleted = await caller.deleteItem({ id: item.id });

    expect(store.delete).toHaveBeenCalledWith(item.id);
    expect(deleted).toEqual(item);
  });

  it("reports an unknown item on delete", async () => {
    const deleting = caller.deleteItem({ id: crypto.randomUUID() });

    await expect(deleting).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("returns the restored item", async () => {
    const item = anItem();
    store.restore.mockReturnValue(item);

    const restored = await caller.restoreItem({ id: item.id });

    expect(store.restore).toHaveBeenCalledWith(item.id);
    expect(restored).toEqual(item);
  });

  it("reports an unknown item on restore", async () => {
    const restoring = caller.restoreItem({ id: crypto.randomUUID() });

    await expect(restoring).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lists an item's changes", async () => {
    const id = crypto.randomUUID();
    const changes = [
      {
        id: crypto.randomUUID(),
        at: "2026-11-22T09:00:00.000Z",
        actor: "agent" as const,
        kind: "moved" as const,
        changes: {},
        relatedName: null,
      },
    ];
    store.changes.mockReturnValue(changes);

    const listed = await caller.listItemChanges({ id });

    expect(store.changes).toHaveBeenCalledWith(id);
    expect(listed).toEqual(changes);
  });

  it("reports an unknown item when listing changes", async () => {
    await expect(
      caller.listItemChanges({ id: crypto.randomUUID() }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("relates two items", async () => {
    const item = anItem();
    const relatedId = crypto.randomUUID();
    store.relate.mockReturnValue(item);

    const result = await caller.relateItems({ id: item.id, relatedId });

    expect(store.relate).toHaveBeenCalledWith({ id: item.id, relatedId });
    expect(result).toEqual(item);
  });

  it("reports an unknown item on relate", async () => {
    await expect(
      caller.relateItems({
        id: crypto.randomUUID(),
        relatedId: crypto.randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("unrelates two items", async () => {
    const item = anItem();
    const relatedId = crypto.randomUUID();
    store.unrelate.mockReturnValue(item);

    const unrelated = await caller.unrelateItems({ id: item.id, relatedId });

    expect(store.unrelate).toHaveBeenCalledWith({ id: item.id, relatedId });
    expect(unrelated).toEqual(item);
  });

  it("lists an item's related items", async () => {
    const id = crypto.randomUUID();
    const items = [anItem()];
    store.related.mockReturnValue(items);

    const listed = await caller.listRelatedItems({ id });

    expect(store.related).toHaveBeenCalledWith(id);
    expect(listed).toEqual(items);
  });

  it("tells a subscriber each time the list changes", async () => {
    const subscription = await caller.listChanged();
    const next = () => subscription[Symbol.asyncIterator]().next();

    const first = next();
    changes.emit("change");
    const second = next();
    changes.emit("change");

    await expect(first).resolves.toEqual({ value: null, done: false });
    await expect(second).resolves.toEqual({ value: null, done: false });
  });

  it("stops listening for changes when the subscriber leaves", async () => {
    const leaving = new AbortController();
    const subscription = await slateRouter
      .createCaller({ store, changes, home }, { signal: leaving.signal })
      .listChanged();
    const next = subscription[Symbol.asyncIterator]().next();

    leaving.abort();

    await expect(next).rejects.toThrow();
    expect(changes.listenerCount("change")).toBe(0);
  });

  it("stops listening for changes when the subscriber stops reading", async () => {
    const subscription = await caller.listChanged();
    const reading = subscription[Symbol.asyncIterator]();
    const next = reading.next();
    changes.emit("change");
    await next;

    await reading.return?.();

    expect(changes.listenerCount("change")).toBe(0);
  });
});
