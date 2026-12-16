import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext } from "@tanstack/react-router";
import type { TRPCOptionsProxy } from "@trpc/tanstack-react-query";
import type { SlateRouter } from "../../../service/src/router.js";
import { App, PageNotFound } from "../App";

export interface SlateRouterContext {
  queryClient: QueryClient;
  trpc: TRPCOptionsProxy<SlateRouter>;
}

export const Route = createRootRouteWithContext<SlateRouterContext>()({
  component: App,
  notFoundComponent: PageNotFound,
});
