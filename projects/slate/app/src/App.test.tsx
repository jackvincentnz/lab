import {
  act,
  expect,
  fireEvent,
  render,
  screen,
  test,
  userEvent,
  vi,
  waitFor,
  within,
} from "@lab/test-utils";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import type { Item, ItemStatus } from "./api";
import { createSlateRouter } from "./router";
import { SlateProvider } from "./SlateProvider";
import { installFakeNavigation } from "./test/navigation";
import {
  type FakeSlateApi,
  fakeSlateApi,
  fakeSlateClients,
  item,
} from "./test/fakes";

interface AppOptions {
  path?: string;
  navigationApi?: boolean;
}

function startApp(
  api: FakeSlateApi,
  { path = "/", navigationApi = false }: AppOptions = {},
) {
  const history = createMemoryHistory({ initialEntries: [path] });
  if (navigationApi) {
    installFakeNavigation(history);
  }
  const clients = fakeSlateClients(api);
  const router = createSlateRouter({ history, ...clients });
  render(
    <SlateProvider {...clients}>
      <RouterProvider router={router} />
    </SlateProvider>,
  );
  return { history, router };
}

async function renderApp(api: FakeSlateApi, path = "/") {
  const { history, router } = startApp(api, { path });
  await act(() => router.load());
  return history;
}

async function renderAppWithNavigationApi(api: FakeSlateApi, path = "/") {
  const { history, router } = startApp(api, { path, navigationApi: true });
  await act(() => router.load());
  return history;
}

test("shows the app name above the list", async () => {
  await renderApp(fakeSlateApi());

  expect(screen.getByRole("heading", { name: "Slate" })).toBeInTheDocument();
  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
});

test("offers the views in order, starting on Today", async () => {
  await renderApp(fakeSlateApi());

  const views = within(screen.getByRole("navigation", { name: "Views" }));
  expect(views.getAllByRole("link").map((view) => view.textContent)).toEqual([
    "Today",
    "Delegated",
    "Deferred",
    "Done",
    "Won't do",
    "Deleted",
  ]);
  expect(views.getByRole("link", { name: "Today" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("shows the view chosen in the sidebar", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  await renderApp(api);
  api.listItems.mockResolvedValue([
    item({ name: "Order monitors", status: "delegated" }),
  ]);

  await user.click(screen.getByRole("link", { name: "Delegated" }));

  expect(await screen.findByText("Order monitors")).toBeInTheDocument();
  expect(api.listItems).toHaveBeenLastCalledWith({ statuses: ["delegated"] });
  expect(screen.getByRole("link", { name: "Delegated" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("shows Today's address in place of the start address", async () => {
  const history = await renderApp(fakeSlateApi());

  expect(history.location.href).toBe("/items/today");
  expect(history.length).toBe(1);
});

test("shows the address of the view chosen in the sidebar", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi());

  await user.click(screen.getByRole("link", { name: "Won't do" }));

  expect(history.location.href).toBe("/items/wont-do");
});

test("shows the view at its address", async () => {
  await renderApp(fakeSlateApi(), "/items/wont-do");

  expect(
    await screen.findByText("Nothing marked won't do."),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Won't do" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("returns to the previous view on Back", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi());
  await user.click(screen.getByRole("link", { name: "Delegated" }));
  await screen.findByText("Nothing delegated.");

  act(() => history.back());

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
});

test.each(["/items/someday", "/items/wontDo", "/elsewhere"])(
  "says that %s is not a page",
  async (path) => {
    await renderApp(fakeSlateApi(), path);

    expect(
      await screen.findByText("This page does not exist. Choose a view."),
    ).toBeInTheDocument();
  },
);

function backButton() {
  return screen.getByRole("button", { name: "Back" });
}

function forwardButton() {
  return screen.getByRole("button", { name: "Forward" });
}

test("offers neither Back nor Forward at the start of history", async () => {
  await renderAppWithNavigationApi(fakeSlateApi());

  expect(backButton()).toBeDisabled();
  expect(forwardButton()).toBeDisabled();
});

test("goes back to the previous view with Back", async () => {
  const user = userEvent.setup();
  await renderAppWithNavigationApi(fakeSlateApi());
  await user.click(screen.getByRole("link", { name: "Delegated" }));
  await screen.findByText("Nothing delegated.");

  await user.click(backButton());

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
  expect(backButton()).toBeDisabled();
  expect(forwardButton()).toBeEnabled();
});

test("goes forward again with Forward", async () => {
  const user = userEvent.setup();
  await renderAppWithNavigationApi(fakeSlateApi());
  await user.click(screen.getByRole("link", { name: "Delegated" }));
  await user.click(backButton());
  await screen.findByText(/Nothing on your slate yet/);

  await user.click(forwardButton());

  expect(await screen.findByText("Nothing delegated.")).toBeInTheDocument();
  expect(forwardButton()).toBeDisabled();
});

test("goes back with Command [ from the search box", async () => {
  const user = userEvent.setup();
  await renderAppWithNavigationApi(fakeSlateApi());
  await user.click(screen.getByRole("link", { name: "Delegated" }));
  await screen.findByText("Nothing delegated.");
  await user.click(searchBox());

  await user.keyboard("{Meta>}[[{/Meta}");

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
});

test("goes forward with Command ] from the search box", async () => {
  const user = userEvent.setup();
  await renderAppWithNavigationApi(fakeSlateApi());
  await user.click(screen.getByRole("link", { name: "Delegated" }));
  await user.click(backButton());
  await screen.findByText(/Nothing on your slate yet/);
  await user.click(searchBox());

  await user.keyboard("{Meta>}]{/Meta}");

  expect(await screen.findByText("Nothing delegated.")).toBeInTheDocument();
});

test("offers Back and Forward when the browser cannot tell where history ends", async () => {
  await renderApp(fakeSlateApi());

  expect(backButton()).toBeEnabled();
  expect(forwardButton()).toBeEnabled();
});

test("goes back with Back when the browser cannot tell where history ends", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi());
  await user.click(screen.getByRole("link", { name: "Delegated" }));
  await screen.findByText("Nothing delegated.");

  await user.click(backButton());

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
});

test("goes back rather than repeating an address when an open item is deleted", async () => {
  const user = userEvent.setup();
  const plan = item({ name: "Plan the week" });
  const api = fakeSlateApi([plan]);
  api.deleteItem.mockResolvedValue(plan);
  const history = await renderAppWithNavigationApi(api, "/items/delegated");
  await user.click(screen.getByRole("link", { name: "Today" }));
  await openPlanTheWeek(user);
  api.listItems.mockResolvedValue([]);

  await user.click(
    screen.getByRole("button", { name: "Delete Plan the week" }),
  );

  await waitFor(() => expect(forwardButton()).toBeEnabled());
  expect(itemPanel()).not.toBeInTheDocument();
  expect(history.location.href).toBe("/items/today");
});

test("replaces the address when an item opened from search results is deleted", async () => {
  const user = userEvent.setup();
  const plan = item({ name: "Plan the week" });
  const api = fakeSlateApi([plan]);
  api.deleteItem.mockResolvedValue(plan);
  const history = await renderAppWithNavigationApi(api);
  await user.type(searchBox(), "plan");
  await screen.findByText(/Search results/);
  await openPlanTheWeek(user);
  api.listItems.mockResolvedValue([]);

  await user.click(
    screen.getByRole("button", { name: "Delete Plan the week" }),
  );

  await waitFor(() => expect(itemPanel()).not.toBeInTheDocument());
  expect(history.location.href).toBe("/items/search?q=plan");
  expect(forwardButton()).toBeDisabled();
});

// The menu button shows only on a narrow window, and a hidden element has no accessible name.
function menuButton(label: string) {
  return screen.getByLabelText(label);
}

test("closes the views on a narrow window once a view is chosen", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi());
  fireEvent.click(menuButton("Show views"));

  await user.click(screen.getByRole("link", { name: "Done" }));

  expect(menuButton("Show views")).toBeInTheDocument();
});

test("offers to hide the views on a narrow window while they show", async () => {
  await renderApp(fakeSlateApi());

  fireEvent.click(menuButton("Show views"));

  expect(menuButton("Hide views")).toBeInTheDocument();
});

async function openItemToDelete(user: ReturnType<typeof userEvent.setup>) {
  const deleted = item({ name: "Plan the week" });
  const api = fakeSlateApi([deleted]);
  api.deleteItem.mockResolvedValue(deleted);
  await renderApp(api);
  await user.click(
    await screen.findByRole("button", { name: "Open Plan the week" }),
  );
  api.listItems.mockResolvedValue([]);
  return screen.getByRole("button", { name: "Delete Plan the week" });
}

test("offers the undo for a deleted item over the page rather than in the list", async () => {
  const user = userEvent.setup();
  const deleteButton = await openItemToDelete(user);

  await user.click(deleteButton);

  const notice = await screen.findByRole("alert");
  expect(screen.getByRole("main")).not.toContainElement(notice);
});

test("stops offering the undo once another view is chosen", async () => {
  const user = userEvent.setup();
  await user.click(await openItemToDelete(user));
  await screen.findByRole("button", { name: "Undo" });

  await user.click(screen.getByRole("link", { name: "Deleted" }));

  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument(),
  );
});

test("keeps offering the undo while it has focus", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  (await openItemToDelete(user)).focus();
  await user.keyboard("{Enter}");
  const undo = await screen.findByRole("button", { name: "Undo" });

  await act(() => vi.advanceTimersByTimeAsync(20_000));

  expect(undo).toHaveFocus();
});

test("searches every item from the header, in place of the view", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  await renderApp(api);
  api.listItems.mockResolvedValue([
    item({ name: "Renew the domain", status: "done" }),
  ]);

  await user.type(
    screen.getByRole("searchbox", { name: "Search every item" }),
    " domain ",
  );

  expect(await screen.findByText("Renew the domain")).toBeInTheDocument();
  expect(api.listItems).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: "domain" }),
  );
  expect(api.listItems).not.toHaveBeenCalledWith(
    expect.objectContaining({ search: "d" }),
  );
});

test("returns to the open view when the search is cleared with Escape", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  await renderApp(api);
  await user.click(screen.getByRole("link", { name: "Deferred" }));
  const search = screen.getByRole("searchbox", { name: "Search every item" });
  await user.type(search, "domain");
  await screen.findByText("No items match “domain”.");

  await user.keyboard("{Escape}");

  expect(search).toHaveValue("");
  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
});

test("returns to the open view when the search is cleared with its button", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi());
  await user.type(
    screen.getByRole("searchbox", { name: "Search every item" }),
    "domain",
  );
  await screen.findByText(/No items match/);

  await user.click(screen.getByRole("button", { name: "Clear search" }));

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
});

test("shows a view chosen in the sidebar during a search", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi());
  const search = screen.getByRole("searchbox", { name: "Search every item" });
  await user.type(search, "domain");
  await screen.findByText(/No items match/);

  await user.click(screen.getByRole("link", { name: "Delegated" }));

  expect(search).toHaveValue("");
  expect(await screen.findByText("Nothing delegated.")).toBeInTheDocument();
});

test("keeps the search when a view opens in a new window", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi());
  const search = screen.getByRole("searchbox", { name: "Search every item" });
  await user.type(search, "domain");
  await screen.findByText(/No items match/);

  fireEvent.click(screen.getByRole("link", { name: "Delegated" }), {
    metaKey: true,
  });

  expect(search).toHaveValue("domain");
  expect(screen.getByText(/No items match/)).toBeInTheDocument();
});

test("focuses the search with Command K", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi());

  await user.keyboard("{Meta>}k{/Meta}");

  expect(
    screen.getByRole("searchbox", { name: "Search every item" }),
  ).toHaveFocus();
});

test("shows the view, not the last results, while a new search waits", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi());
  const search = screen.getByRole("searchbox", { name: "Search every item" });
  await user.type(search, "domain");
  await screen.findByText(/No items match/);

  await user.clear(search);
  await user.type(search, "x");

  expect(screen.queryByText(/No items match/)).not.toBeInTheDocument();
  expect(screen.getByText(/Nothing on your slate yet/)).toBeInTheDocument();
});

async function openPlanTheWeek(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole("button", { name: "Open Plan the week" }),
  );
}

function itemPanel() {
  return screen.queryByRole("complementary", { name: "Item details" });
}

function searchBox() {
  return screen.getByRole("searchbox", { name: "Search every item" });
}

test("adds one history entry for a search however it changes", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi());
  await user.type(searchBox(), "dom");
  await screen.findByText("No items match “dom”.");

  await user.type(searchBox(), "ain");

  expect(
    await screen.findByText("No items match “domain”."),
  ).toBeInTheDocument();
  expect(history.location.href).toBe("/items/search?q=domain");
  expect(history.length).toBe(2);
});

test("returns on Back to the view and item open before a search", async () => {
  const user = userEvent.setup();
  const plan = item({ name: "Plan the week" });
  const history = await renderApp(fakeSlateApi([plan]));
  await openPlanTheWeek(user);
  await user.type(searchBox(), "plan");
  await screen.findByText(/Search results/);

  act(() => history.back());

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
  expect(history.location.href).toBe(`/items/today?item=${plan.id}`);
  expect(searchBox()).toHaveValue("");
});

test("returns to the view a search started from when it is cleared", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi(), "/items/deferred");
  await user.type(searchBox(), "domain");
  await screen.findByText("No items match “domain”.");

  await user.click(screen.getByRole("button", { name: "Clear search" }));

  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
  expect(history.location.href).toBe("/items/deferred");
});

test("shows a search again on Back after it is cleared", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi());
  await user.type(searchBox(), "domain");
  await screen.findByText("No items match “domain”.");
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  await screen.findByText(/Nothing on your slate yet/);

  act(() => history.back());

  expect(
    await screen.findByText("No items match “domain”."),
  ).toBeInTheDocument();
  expect(searchBox()).toHaveValue("domain");
});

test("leaves a search on Back while a change to it waits", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi());
  await user.type(searchBox(), "dom");
  await screen.findByText("No items match “dom”.");
  await user.type(searchBox(), "ain");

  act(() => history.back());

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(history.location.href).toBe("/items/today");
});

test("returns to the view a search started from after visiting another view", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi(), "/items/deferred");
  await user.type(searchBox(), "domain");
  await screen.findByText("No items match “domain”.");
  await user.click(screen.getByRole("link", { name: "Done" }));
  await screen.findByText("Nothing done yet.");
  act(() => history.back());
  await screen.findByText("No items match “domain”.");

  await user.click(screen.getByRole("button", { name: "Clear search" }));

  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
});

test("returns to the view an earlier search started from when it is cleared", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi(), "/items/deferred");
  await user.type(searchBox(), "domain");
  await screen.findByText("No items match “domain”.");
  await user.click(screen.getByRole("link", { name: "Done" }));
  await user.type(searchBox(), "zebra");
  await screen.findByText("No items match “zebra”.");
  act(() => history.go(-2));
  await screen.findByText("No items match “domain”.");

  await user.click(screen.getByRole("button", { name: "Clear search" }));

  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
});

test("stays on a view left by Back while its first search waits", async () => {
  const user = userEvent.setup();
  const history = await renderApp(fakeSlateApi(), "/items/deferred");
  await user.click(screen.getByRole("link", { name: "Done" }));
  await screen.findByText("Nothing done yet.");
  await user.type(searchBox(), "domain");

  act(() => history.back());

  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(history.location.href).toBe("/items/deferred");
});

test("returns to the view a search started from after opening one of its results", async () => {
  const user = userEvent.setup();
  const history = await renderApp(
    fakeSlateApi([item({ name: "Plan the week" })]),
    "/items/deferred",
  );
  await user.type(searchBox(), "plan");
  await screen.findByText(/Search results/);
  await openPlanTheWeek(user);
  await user.click(screen.getByRole("button", { name: "Close details" }));

  await user.click(screen.getByRole("button", { name: "Clear search" }));

  await waitFor(() => expect(history.location.href).toBe("/items/deferred"));
});

test("shows the search in the address", async () => {
  await renderApp(fakeSlateApi(), "/items/search?q=domain");

  expect(
    await screen.findByText("No items match “domain”."),
  ).toBeInTheDocument();
  expect(searchBox()).toHaveValue("domain");
});

test("shows an item opened from search results in the address", async () => {
  const user = userEvent.setup();
  const plan = item({ name: "Plan the week" });
  const history = await renderApp(fakeSlateApi([plan]));
  await user.type(searchBox(), "plan");
  await screen.findByText(/Search results/);

  await openPlanTheWeek(user);

  expect(history.location.href).toBe(`/items/search?q=plan&item=${plan.id}`);
});

test.each([
  ["no text", ""],
  ["only spaces", "%20%20"],
  ["text over the longest search", "x".repeat(201)],
])("starts on Today for a search address with %s", async (_label, text) => {
  const history = await renderApp(fakeSlateApi(), `/items/search?q=${text}`);

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
  expect(history.location.href).toBe("/items/today");
});

test("keeps an item open while its search changes", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi([item({ name: "Plan the week" })]);
  await renderApp(api);
  const search = screen.getByRole("searchbox", { name: "Search every item" });
  await user.type(search, "plan");
  await screen.findByText(/Search results/);
  await openPlanTheWeek(user);

  await user.type(search, " week");

  await waitFor(() =>
    expect(api.listItems).toHaveBeenCalledWith(
      expect.objectContaining({ search: "plan week" }),
    ),
  );
  expect(itemPanel()).toBeInTheDocument();
});

test("keeps the item in a search's address while its results load", async () => {
  const plan = item({ name: "Plan the week" });
  const review = item({ name: "Review the month" });
  let showReviewResults!: (items: Item[]) => void;
  const reviewResults = new Promise<Item[]>(
    (resolve) => (showReviewResults = resolve),
  );
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) =>
    input?.search === "review" ? reviewResults : Promise.resolve([plan]),
  );
  const history = await renderApp(api, `/items/search?q=plan&item=${plan.id}`);
  await screen.findByRole("complementary", { name: "Item details" });
  act(() => history.push(`/items/search?q=review&item=${review.id}`));

  await act(async () => showReviewResults([review]));

  expect(
    within(
      await screen.findByRole("complementary", { name: "Item details" }),
    ).getByRole("button", { name: "Delete Review the month" }),
  ).toBeInTheDocument();
  expect(history.location.href).toBe(
    `/items/search?q=review&item=${review.id}`,
  );
});

test("closes the open item when a search starts", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi([item({ name: "Plan the week" })]));
  await openPlanTheWeek(user);

  await user.type(
    screen.getByRole("searchbox", { name: "Search every item" }),
    "plan",
  );

  await screen.findByText(/Search results/);
  expect(itemPanel()).not.toBeInTheDocument();
});

test("returns to the view with no item open when the search is cleared", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi([item({ name: "Plan the week" })]));
  await openPlanTheWeek(user);
  await user.type(
    screen.getByRole("searchbox", { name: "Search every item" }),
    "plan",
  );
  await screen.findByText(/Search results/);

  await user.click(screen.getByRole("button", { name: "Clear search" }));

  await waitFor(() =>
    expect(screen.queryByText(/Search results/)).not.toBeInTheDocument(),
  );
  expect(
    screen.getByRole("button", { name: "Open Plan the week" }),
  ).toBeInTheDocument();
  expect(itemPanel()).not.toBeInTheDocument();
});

test("keeps an item open when its view is chosen again", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi([item({ name: "Plan the week" })]));
  await openPlanTheWeek(user);

  await user.click(screen.getByRole("link", { name: "Today" }));

  expect(itemPanel()).toBeInTheDocument();
});

test("closes the open item when another view is chosen", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi([item({ name: "Plan the week" })]));
  await openPlanTheWeek(user);

  await user.click(screen.getByRole("link", { name: "Delegated" }));

  await screen.findByRole("heading", { name: "Delegated" });
  expect(itemPanel()).not.toBeInTheDocument();
});

test("reopens an item on Forward after Back closed it", async () => {
  const user = userEvent.setup();
  const history = await renderApp(
    fakeSlateApi([item({ name: "Plan the week" })]),
  );
  await openPlanTheWeek(user);
  act(() => history.back());
  await waitFor(() => expect(itemPanel()).not.toBeInTheDocument());

  act(() => history.forward());

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
});

test("focuses the search with Command K from another text box", async () => {
  const user = userEvent.setup();
  await renderApp(fakeSlateApi());
  await user.click(screen.getByRole("textbox", { name: "New item" }));

  await user.keyboard("{Meta>}k{/Meta}");

  expect(
    screen.getByRole("searchbox", { name: "Search every item" }),
  ).toHaveFocus();
});

function linkTo(id: string) {
  return `/items?item=${id}`;
}

test.each<[ItemStatus, string]>([
  ["todo", "Today"],
  ["in_progress", "Today"],
  ["done", "Done"],
  ["deferred", "Deferred"],
  ["delegated", "Delegated"],
  ["wont_do", "Won't do"],
])("opens a linked %s item in the %s view", async (status, view) => {
  const linked = item({ name: "Order monitors", status });
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) =>
    Promise.resolve(input?.deleted ? [] : [linked]),
  );

  await renderApp(api, linkTo(linked.id));

  const panel = await screen.findByRole("complementary", {
    name: "Item details",
  });
  expect(
    within(panel).getByRole("heading", { name: "Order monitors" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: view })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("replaces a link with the address of its item's view", async () => {
  const linked = item({ name: "Order monitors", status: "done" });
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) =>
    Promise.resolve(input?.deleted ? [] : [linked]),
  );

  const history = await renderApp(api, linkTo(linked.id));

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
  expect(history.location.href).toBe(`/items/done?item=${linked.id}`);
  expect(history.length).toBe(1);
});

test("shows the open item in the address", async () => {
  const user = userEvent.setup();
  const plan = item({ name: "Plan the week" });
  const history = await renderApp(fakeSlateApi([plan]));

  await openPlanTheWeek(user);

  expect(history.location.href).toBe(`/items/today?item=${plan.id}`);
  expect(history.length).toBe(2);
});

test("returns to a closed item on Back", async () => {
  const user = userEvent.setup();
  const history = await renderApp(
    fakeSlateApi([item({ name: "Plan the week" })]),
  );
  await openPlanTheWeek(user);
  await user.click(screen.getByRole("button", { name: "Close details" }));

  act(() => history.back());

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
});

test("opens the item in the address", async () => {
  const plan = item({ name: "Plan the week" });

  await renderApp(fakeSlateApi([plan]), `/items/today?item=${plan.id}`);

  expect(
    within(
      await screen.findByRole("complementary", { name: "Item details" }),
    ).getByRole("heading", { name: "Plan the week" }),
  ).toBeInTheDocument();
});

test("moves an item's address to the view it is in now", async () => {
  const moved = item({ name: "Order monitors", status: "deferred" });
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) =>
    Promise.resolve(input?.statuses && !input.deleted ? [moved] : []),
  );

  const history = await renderApp(api, `/items/today?item=${moved.id}`);

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
  expect(history.location.href).toBe(`/items/deferred?item=${moved.id}`);
  expect(history.length).toBe(1);
});

test("keeps an item's address on a view that still lists it", async () => {
  const doneToday = item({ name: "Order monitors", status: "done" });

  const history = await renderApp(
    fakeSlateApi([doneToday]),
    `/items/today?item=${doneToday.id}`,
  );

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
  expect(history.location.href).toBe(`/items/today?item=${doneToday.id}`);
});

test("moves a deleted item's address to the Deleted view", async () => {
  const deleted = item({ name: "Order monitors" });
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) =>
    Promise.resolve(input?.deleted ? [deleted] : []),
  );

  const history = await renderApp(api, `/items/today?item=${deleted.id}`);

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
  expect(history.location.href).toBe(`/items/deleted?item=${deleted.id}`);
});

test.each([
  ["an item that does not exist", crypto.randomUUID()],
  ["a value that is not an item id", "not-an-id"],
])(
  "shows the view with no item open for the address of %s",
  async (_label, id) => {
    const history = await renderApp(fakeSlateApi(), `/items/today?item=${id}`);

    expect(
      await screen.findByText(/Nothing on your slate yet/),
    ).toBeInTheDocument();
    expect(itemPanel()).not.toBeInTheDocument();
    expect(history.location.href).toBe("/items/today");
  },
);

test("starts a link with no item on Today", async () => {
  const history = await renderApp(fakeSlateApi(), "/items");

  expect(history.location.href).toBe("/items/today");
});

test("closes a deleted item without adding a history entry", async () => {
  const user = userEvent.setup();
  const plan = item({ name: "Plan the week" });
  const api = fakeSlateApi([plan]);
  api.deleteItem.mockResolvedValue(plan);
  const history = await renderApp(api);
  await openPlanTheWeek(user);
  api.listItems.mockResolvedValue([]);

  await user.click(
    screen.getByRole("button", { name: "Delete Plan the week" }),
  );

  await waitFor(() => expect(itemPanel()).not.toBeInTheDocument());
  expect(history.location.href).toBe("/items/today");
  expect(history.length).toBe(2);
});

function relatedAcrossViews() {
  const plan = item({ name: "Plan the week" });
  const travel = item({ name: "Book travel", status: "deferred" });
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) => {
    if (input?.search !== undefined) {
      return Promise.resolve([plan]);
    }
    if (input?.statuses?.length === 1) {
      return Promise.resolve(input.statuses[0] === "deferred" ? [travel] : []);
    }
    if (input?.statuses !== undefined) {
      return Promise.resolve(input.deleted ? [] : [plan, travel]);
    }
    return Promise.resolve([plan]);
  });
  api.listRelatedItems.mockImplementation(({ id }) =>
    Promise.resolve(id === plan.id ? [travel] : [plan]),
  );
  return { api, travel };
}

test("opens a related item from another view in its view", async () => {
  const user = userEvent.setup();
  const { api, travel } = relatedAcrossViews();
  const history = await renderApp(api);
  await openPlanTheWeek(user);

  await user.click(await screen.findByRole("link", { name: "Book travel" }));

  expect(
    within(
      await screen.findByRole("complementary", { name: "Item details" }),
    ).getByRole("heading", { name: "Book travel" }),
  ).toBeInTheDocument();
  expect(history.location.href).toBe(`/items/deferred?item=${travel.id}`);
});

test("leaves the search to open a related item outside its results", async () => {
  const user = userEvent.setup();
  const { api } = relatedAcrossViews();
  await renderApp(api);
  const search = screen.getByRole("searchbox", { name: "Search every item" });
  await user.type(search, "plan");
  await screen.findByText(/Search results/);
  await openPlanTheWeek(user);

  await user.click(await screen.findByRole("link", { name: "Book travel" }));

  expect(
    within(
      await screen.findByRole("complementary", { name: "Item details" }),
    ).getByRole("heading", { name: "Book travel" }),
  ).toBeInTheDocument();
  expect(search).toHaveValue("");
});

function findLinkedItemSlowly() {
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) =>
    input?.statuses?.length === 6 && !input.deleted && !input.search
      ? new Promise(() => undefined)
      : Promise.resolve([]),
  );
  return api;
}

test("shows the view chosen while a linked item is still being found", async () => {
  const user = userEvent.setup();
  startApp(findLinkedItemSlowly(), { path: linkTo(crypto.randomUUID()) });

  await user.click(await screen.findByRole("link", { name: "Deferred" }));

  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
});

test("shows a search made while a linked item is still being found", async () => {
  const user = userEvent.setup();
  startApp(findLinkedItemSlowly(), { path: linkTo(crypto.randomUUID()) });

  await user.type(
    await screen.findByRole("searchbox", { name: "Search every item" }),
    "zebra",
  );

  expect(
    await screen.findByText("No items match “zebra”."),
  ).toBeInTheDocument();
});

test("opens a deleted linked item in the Deleted view", async () => {
  const linked = item({ name: "Order monitors" });
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) =>
    Promise.resolve(input?.deleted ? [linked] : []),
  );

  await renderApp(api, linkTo(linked.id));

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Deleted" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("starts on Today when a linked item is not found", async () => {
  await renderApp(fakeSlateApi(), linkTo(crypto.randomUUID()));

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Today" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    screen.queryByRole("complementary", { name: "Item details" }),
  ).not.toBeInTheDocument();
});
