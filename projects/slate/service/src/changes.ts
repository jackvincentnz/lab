import { EventEmitter } from "node:events";
import { type Store } from "./operations.js";

export class ListChanges extends EventEmitter<{ change: [] }> {}

export function announceChanges(store: Store, changes: ListChanges): Store {
  function announced<T>(result: T): T {
    changes.emit("change");
    return result;
  }

  return {
    list: (input) => store.list(input),
    add: (name, description, sources, dueDate) =>
      announced(store.add(name, description, sources, dueDate)),
    update: (input) => announced(store.update(input)),
    move: (input) => announced(store.move(input)),
    delete: (id) => announced(store.delete(id)),
    restore: (id) => announced(store.restore(id)),
    get: (id) => store.get(id),
    changes: (id) => store.changes(id),
    relate: (input) => announced(store.relate(input)),
    unrelate: (input) => announced(store.unrelate(input)),
    related: (id) => store.related(id),
    settings: () => store.settings(),
    updateSettings: (input) => announced(store.updateSettings(input)),
  };
}
