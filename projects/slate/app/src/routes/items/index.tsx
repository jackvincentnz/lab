import { createFileRoute, redirect } from "@tanstack/react-router";
import { ItemPending } from "../../App";
import { findItemView } from "../../itemLink";
import { itemSearch } from "../../openItem";

export const Route = createFileRoute("/items/")({
  validateSearch: itemSearch,
  beforeLoad: async ({ search: { item }, context }) => {
    const view =
      item === undefined
        ? undefined
        : await findItemView(context.queryClient, context.trpc, item);
    throw redirect({
      to: "/items/$view",
      params: { view: view ?? "today" },
      search: view === undefined ? {} : { item },
      replace: true,
    });
  },
  pendingComponent: ItemPending,
  pendingMs: 0,
});
