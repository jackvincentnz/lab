import {
  type AddItemInput,
  addItemInput,
  type DeleteItemInput,
  deleteItemInput,
  type GetItemInput,
  getItemInput,
  type ListItemChangesInput,
  listItemChangesInput,
  type ListItemsInput,
  listItemsInput,
  type MoveItemInput,
  moveItemInput,
  type RestoreItemInput,
  restoreItemInput,
  type UpdateItemInput,
  updateItemInput,
} from "./item.js";
import { type ItemStore } from "./store.js";

export type Store = Pick<
  ItemStore,
  "list" | "add" | "update" | "move" | "delete" | "restore" | "get" | "changes"
>;

export const operations = {
  listItems: {
    input: listItemsInput,
    run: (store: Store, input: ListItemsInput = {}) => store.list(input),
  },
  addItem: {
    input: addItemInput,
    run: (
      store: Store,
      { name, description, sources, dueDate }: AddItemInput,
    ) => store.add(name, description, sources, dueDate),
  },
  updateItem: {
    input: updateItemInput,
    run: (store: Store, input: UpdateItemInput) => store.update(input),
  },
  moveItem: {
    input: moveItemInput,
    run: (store: Store, input: MoveItemInput) => store.move(input),
  },
  deleteItem: {
    input: deleteItemInput,
    run: (store: Store, { id }: DeleteItemInput) => store.delete(id),
  },
  restoreItem: {
    input: restoreItemInput,
    run: (store: Store, { id }: RestoreItemInput) => store.restore(id),
  },
  getItem: {
    input: getItemInput,
    run: (store: Store, { id }: GetItemInput) => store.get(id),
  },
  listItemChanges: {
    input: listItemChangesInput,
    run: (store: Store, { id }: ListItemChangesInput) => store.changes(id),
  },
};

export type OperationName = keyof typeof operations;

export const webOnly = [
  "listItemChanges",
] as const satisfies readonly OperationName[];

export const agentOnly = [
  "getItem",
] as const satisfies readonly OperationName[];

export type WebOperationName = Exclude<
  OperationName,
  (typeof agentOnly)[number]
>;

export type AgentOperationName = Exclude<
  OperationName,
  (typeof webOnly)[number]
>;
