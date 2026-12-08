import {
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
} from "@tanstack/react-router";
import { App, PageNotFound, ViewPage } from "./App";
import { type ViewName, views } from "./views";

interface SlateRouterOptions {
  history: RouterHistory;
}

export function createSlateRouter({ history }: SlateRouterOptions) {
  const rootRoute = createRootRoute({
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
        search: true,
        replace: true,
      });
    },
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
    component: function ViewRoute() {
      return <ViewPage view={viewRoute.useParams().view} />;
    },
  });

  return createRouter({
    routeTree: rootRoute.addChildren([startRoute, viewRoute]),
    history,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createSlateRouter>;
  }
}

function viewPath(name: ViewName): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function viewAt(path: string): ViewName | undefined {
  return (Object.keys(views) as ViewName[]).find(
    (name) => viewPath(name) === path,
  );
}
