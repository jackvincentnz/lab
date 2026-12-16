import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
} from "@tanstack/react-router";
import {
  createTRPCOptionsProxy,
  type TRPCOptionsProxy,
} from "@trpc/tanstack-react-query";
import { useCallback } from "react";
import { z } from "zod";
import type { SlateRouter } from "../../service/src/router.js";
import type { SlateClient } from "./api";
import { App, ItemPending, PageNotFound, ViewPage } from "./App";
import { findItemView } from "./itemLink";
import { type ViewName, views } from "./views";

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

type ItemSearch = z.infer<typeof itemSearch>;

// Another item may open before this navigation lands, so the check reads the address then.
function withoutItem(id: string) {
  return <Search extends ItemSearch>(previous: Search): Search =>
    previous.item === id ? { ...previous, item: undefined } : previous;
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

      const onItemGone = useCallback(
        (id: string) =>
          void navigate({ search: withoutItem(id), replace: true }),
        [navigate],
      );

      return (
        <ViewPage
          view={view}
          openId={item}
          onOpen={(id) => void navigate({ search: { item: id } })}
          onClose={(id) => void navigate({ search: withoutItem(id) })}
          onItemGone={onItemGone}
        />
      );
    },
  });

  return createRouter({
    routeTree: rootRoute.addChildren([startRoute, itemRoute, viewRoute]),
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
