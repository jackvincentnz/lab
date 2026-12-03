import { type PropsWithChildren, useState } from "react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";

// Gives links a router without rendering routes, which happens only after the router loads.
export function TestRouterContext({ children }: PropsWithChildren) {
  const [router] = useState(() =>
    createRouter({
      routeTree: createRootRoute(),
      history: createMemoryHistory(),
    }),
  );

  return (
    <RouterContextProvider router={router}>{children}</RouterContextProvider>
  );
}
