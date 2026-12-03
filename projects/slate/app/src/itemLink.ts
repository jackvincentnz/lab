import type { QueryClient } from "@tanstack/react-query";
import type { TRPCOptionsProxy } from "@trpc/tanstack-react-query";
import type { SlateRouter } from "../../service/src/router.js";
import type { Item } from "./api";
import { everyStatus } from "./statuses";
import type { ViewName } from "./views";

export function itemLink(item: Item): string {
  const link = new URL("/items", window.location.origin);
  link.searchParams.set("item", item.id);
  return link.href;
}

export async function findItemView(
  queryClient: QueryClient,
  trpc: TRPCOptionsProxy<SlateRouter>,
  id: string,
): Promise<ViewName | undefined> {
  try {
    const kept = await queryClient.fetchQuery(
      trpc.listItems.queryOptions({
        statuses: everyStatus,
        doneTodayOnly: false,
      }),
    );
    const keptItem = kept.find((item) => item.id === id);
    if (keptItem !== undefined) {
      return viewOf(keptItem);
    }
    const deleted = await queryClient.fetchQuery(
      trpc.listItems.queryOptions({
        deleted: true,
        statuses: everyStatus,
        doneTodayOnly: false,
      }),
    );
    return deleted.some((item) => item.id === id) ? "deleted" : undefined;
  } catch {
    return undefined;
  }
}

export function viewOf(item: Item): ViewName {
  switch (item.status) {
    case "todo":
    case "in_progress":
      return "today";
    case "wont_do":
      return "wontDo";
    default:
      return item.status;
  }
}
