import { useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useRef } from "react";
import { z } from "zod";
import { previousEntryIs } from "./historyEntries";
import { MAX_SEARCH_LENGTH } from "./views";

export const itemSearch = z.object({
  item: z.uuid().optional().catch(undefined),
});

export const textSearch = itemSearch.extend({
  q: z.string().trim().min(1).max(MAX_SEARCH_LENGTH).catch(""),
});

type ItemSearch = z.infer<typeof itemSearch>;

type SearchUpdate = <Search extends ItemSearch>(previous: Search) => Search;

export type ChangeOpenItem = (update: SearchUpdate, replace: boolean) => void;

function withItem(id: string): SearchUpdate {
  return (previous) => ({ ...previous, item: id });
}

// Another item may open before this navigation lands, so the check reads the address then.
function withoutItem(id: string): SearchUpdate {
  return (previous) =>
    previous.item === id ? { ...previous, item: undefined } : previous;
}

interface OpenItemAddress {
  openId: string | undefined;
  change: ChangeOpenItem;
  closedHref?: string;
}

export function useOpenItemHandlers({
  openId,
  change,
  closedHref,
}: OpenItemAddress) {
  const router = useRouter();
  const goingBackFrom = useRef<string>(undefined);
  useEffect(() => {
    if (openId !== goingBackFrom.current) {
      goingBackFrom.current = undefined;
    }
  }, [openId]);
  // Replacing the address with the one before it would leave two entries alike, so Back would seem to do nothing.
  const onItemGone = useCallback(
    (id: string) => {
      if (id !== openId || id === goingBackFrom.current) {
        return;
      }
      if (closedHref !== undefined && previousEntryIs(closedHref)) {
        goingBackFrom.current = id;
        router.history.back();
      } else {
        change(withoutItem(id), true);
      }
    },
    [openId, closedHref, change, router],
  );

  return {
    openId,
    onOpen: (id: string) => change(withItem(id), false),
    onClose: (id: string) => change(withoutItem(id), false),
    onItemGone,
  };
}
