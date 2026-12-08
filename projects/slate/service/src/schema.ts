import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import type { ItemChangeDetails, ItemSource } from "./item.js";

export const itemStatuses = [
  "todo",
  "in_progress",
  "done",
  "deferred",
  "wont_do",
  "delegated",
] as const;

export const item = sqliteTable(
  "item",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    description: text().notNull().default(""),
    sources: text({ mode: "json" })
      .$type<ItemSource[]>()
      .notNull()
      .default(sql`'[]'`),
    status: text({ enum: itemStatuses }).notNull(),
    // SQLite compares text byte by byte, the same order fractional-indexing's keys sort in.
    rank: text().notNull().unique(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    deleted: integer({ mode: "boolean" }).notNull().default(false),
    doneAt: text("done_at"),
    dueDate: text("due_date"),
  },
  (table) => [
    check(
      "item_status",
      sql`${table.status} IN (${sql.raw(itemStatuses.map((status) => `'${status}'`).join(", "))})`,
    ),
  ],
);

const actors = ["user", "agent"] as const;

const itemChangeKinds = [
  "added",
  "updated",
  "moved",
  "deleted",
  "restored",
  "related",
  "unrelated",
] as const;

export const itemChange = sqliteTable(
  "item_change",
  {
    id: text().primaryKey(),
    itemId: text("item_id")
      .notNull()
      .references(() => item.id),
    at: text().notNull(),
    actor: text({ enum: actors }).notNull(),
    kind: text({ enum: itemChangeKinds }).notNull(),
    changes: text({ mode: "json" })
      .$type<ItemChangeDetails>()
      .notNull()
      .default(sql`'{}'`),
  },
  (table) => [index("item_change_item_id").on(table.itemId)],
);

export const itemRelation = sqliteTable(
  "item_relation",
  {
    itemId: text("item_id")
      .notNull()
      .references(() => item.id),
    relatedId: text("related_id")
      .notNull()
      .references(() => item.id),
  },
  (table) => [
    primaryKey({ columns: [table.itemId, table.relatedId] }),
    index("item_relation_related_id").on(table.relatedId),
    check("item_relation_order", sql`${table.itemId} < ${table.relatedId}`),
  ],
);

export const setting = sqliteTable("setting", {
  name: text().primaryKey(),
  value: text({ mode: "json" }).notNull(),
});
