import { type PropsWithChildren, useState } from "react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";

// Rendering routes waits for the router to load, which would make every component test wait.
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
