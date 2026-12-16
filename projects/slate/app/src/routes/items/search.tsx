import { createFileRoute, redirect } from "@tanstack/react-router";
import { useCallback } from "react";
import {
  type ChangeOpenItem,
  textSearch,
  useOpenItemHandlers,
} from "../../openItem";
import { ItemsPage } from "../../pages/ItemsPage";

export const Route = createFileRoute("/items/search")({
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
  component: SearchRoute,
});

function SearchRoute() {
  const { q, item } = Route.useSearch();
  const navigate = Route.useNavigate();
  const change = useCallback<ChangeOpenItem>(
    (update, replace) =>
      void navigate({
        search: update,
        state: (previous) => previous,
        replace,
      }),
    [navigate],
  );
  // Search results leave out a deleted item, so going back to them would leave Forward closing it again.
  const handlers = useOpenItemHandlers({ openId: item, change });

  return <ItemsPage view="today" search={q} {...handlers} />;
}
