import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useCallback } from "react";
import { findItemView } from "../../itemLink";
import {
  type ChangeOpenItem,
  itemSearch,
  useOpenItemHandlers,
} from "../../openItem";
import { ItemsPage } from "../../pages/ItemsPage";
import { type ViewName, viewAt, viewPath, views } from "../../views";
import type { SlateRouterContext } from "../__root";

export const Route = createFileRoute("/items/$view")({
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
  component: ViewRoute,
});

function ViewRoute() {
  const { view } = Route.useParams();
  const { item } = Route.useSearch();
  const navigate = Route.useNavigate();
  const change = useCallback<ChangeOpenItem>(
    (update, replace) => void navigate({ search: update, replace }),
    [navigate],
  );
  const router = useRouter();
  const handlers = useOpenItemHandlers({
    openId: item,
    change,
    closedHref: router.buildLocation({
      to: "/items/$view",
      params: { view },
    }).href,
  });

  return <ItemsPage key={view} view={view} {...handlers} />;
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
