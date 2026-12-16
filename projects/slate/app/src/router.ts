import type { QueryClient } from "@tanstack/react-query";
import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import type { SlateClient } from "./api";
import { routeTree } from "./routeTree.gen";
import type { ViewName } from "./views";

interface SlateRouterOptions {
  history: RouterHistory;
  client: SlateClient;
  queryClient: QueryClient;
}

export function createSlateRouter({
  history,
  client,
  queryClient,
}: SlateRouterOptions) {
  return createRouter({
    routeTree,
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
