import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
  useRouter,
} from "@tanstack/react-router";
import {
  createTRPCOptionsProxy,
  type TRPCOptionsProxy,
} from "@trpc/tanstack-react-query";
import { useCallback, useEffect, useRef } from "react";
import { z } from "zod";
import type { SlateRouter } from "../../service/src/router.js";
import type { SlateClient } from "./api";
import { App, ItemPending, PageNotFound } from "./App";
import { previousEntryIs } from "./historyEntries";
import { findItemView } from "./itemLink";
import { ItemsPage } from "./pages/ItemsPage";
import { MAX_SEARCH_LENGTH, type ViewName, views } from "./views";

interface SlateRouterOptions {
  history: RouterHistory;
  client: SlateClient;
  queryClient: QueryClient;
}

interface SlateRouterContext {
  queryClient: QueryClient;
  trpc: TRPCOptionsProxy<SlateRouter>;
}

const itemSearch = z.object({
  item: z.uuid().optional().catch(undefined),
});

const textSearch = itemSearch.extend({
  q: z.string().trim().min(1).max(MAX_SEARCH_LENGTH).catch(""),
});

type ItemSearch = z.infer<typeof itemSearch>;

type SearchUpdate = <Search extends ItemSearch>(previous: Search) => Search;

type ChangeOpenItem = (update: SearchUpdate, replace: boolean) => void;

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
  closedHref: string;
  change: ChangeOpenItem;
}

function useOpenItemHandlers({ openId, closedHref, change }: OpenItemAddress) {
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
      if (previousEntryIs(closedHref)) {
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

export function createSlateRouter({
  history,
  client,
  queryClient,
}: SlateRouterOptions) {
  const rootRoute = createRootRouteWithContext<SlateRouterContext>()({
    component: App,
    notFoundComponent: PageNotFound,
  });

  const startRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    beforeLoad: () => {
      throw redirect({
        to: "/items/$view",
        params: { view: "today" },
        replace: true,
      });
    },
  });

  const itemRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "items",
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

  const viewRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "items/$view",
    params: {
      parse: ({ view }) => {
        const name = viewAt(view);
        return name === undefined ? false : { view: name };
      },
      stringify: ({ view }) => ({ view: viewPath(view) }),
    },
    validateSearch: itemSearch,
    beforeLoad: ({ params: { view }, search: { item }, context }) =>
      item === undefined || isListed(context, view, item)
        ? undefined
        : moveToItemView(context, view, item),
    component: function ViewRoute() {
      const { view } = viewRoute.useParams();
      const { item } = viewRoute.useSearch();
      const navigate = viewRoute.useNavigate();
      const change = useCallback<ChangeOpenItem>(
        (update, replace) => void navigate({ search: update, replace }),
        [navigate],
      );
      const router = useRouter();
      const handlers = useOpenItemHandlers({
        openId: item,
        closedHref: router.buildLocation({
          to: "/items/$view",
          params: { view },
        }).href,
        change,
      });

      return <ItemsPage key={view} view={view} {...handlers} />;
    },
  });

  const searchRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "items/search",
    validateSearch: textSearch,
    beforeLoad: ({ search: { q } }) => {
      if (q === "") {
        throw redirect({
          to: "/items/$view",
          params: { view: "today" },
          replace: true,
        });
      }
    },
    component: function SearchRoute() {
      const { q, item } = searchRoute.useSearch();
      const navigate = searchRoute.useNavigate();
      const change = useCallback<ChangeOpenItem>(
        (update, replace) =>
          void navigate({
            search: update,
            state: (previous) => previous,
            replace,
          }),
        [navigate],
      );
      const router = useRouter();
      const handlers = useOpenItemHandlers({
        openId: item,
        closedHref: router.buildLocation({
          to: "/items/search",
          search: { q },
        }).href,
        change,
      });

      return <ItemsPage view="today" search={q} {...handlers} />;
    },
  });

  return createRouter({
    routeTree: rootRoute.addChildren([
      startRoute,
      itemRoute,
      viewRoute,
      searchRoute,
    ]),
    history,
    context: {
      queryClient,
      trpc: createTRPCOptionsProxy({ client, queryClient }),
    },
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createSlateRouter>;
  }

  interface HistoryState {
    startView?: ViewName;
  }
}

async function moveToItemView(
  context: SlateRouterContext,
  view: ViewName,
  item: string,
): Promise<void> {
  const list = await context.queryClient
    .fetchQuery(context.trpc.listItems.queryOptions(views[view].query))
    .catch(() => []);
  if (list.some((listed) => listed.id === item)) {
    return;
  }
  const itemView = await findItemView(context.queryClient, context.trpc, item);
  if (itemView === view) {
    return;
  }
  throw redirect({
    to: "/items/$view",
    params: { view: itemView ?? view },
    search: itemView === undefined ? {} : { item },
    replace: true,
  });
}

// A list the window holds is current until a change marks it out of date.
function isListed(
  { queryClient, trpc }: SlateRouterContext,
  view: ViewName,
  id: string,
): boolean {
  const list = queryClient.getQueryState(
    trpc.listItems.queryKey(views[view].query),
  );
  return (
    list?.isInvalidated === false &&
    list.data?.some((item) => item.id === id) === true
  );
}

function viewPath(name: ViewName): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function viewAt(path: string): ViewName | undefined {
  return (Object.keys(views) as ViewName[]).find(
    (name) => viewPath(name) === path,
  );
}
