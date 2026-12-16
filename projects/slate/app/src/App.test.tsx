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
import type { ItemStatus } from "./api";
import { createSlateRouter } from "./router";
import {
  type FakeSlateApi,
  fakeSlateApi,
  item,
  withSlateApi,
} from "./test/fakes";

async function renderApp(api: FakeSlateApi, path = "/") {
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createSlateRouter({ history });
  await router.load();
  render(<RouterProvider router={router} />, { wrapper: withSlateApi(api) });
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

test("shows no item open on returning with Forward to a view that Back left", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  const plan = item({ name: "Plan the week" });
  api.listItems.mockImplementation((input) =>
    Promise.resolve(input?.statuses ? [] : [plan]),
  );
  const history = await renderApp(api, "/items/delegated");
  await user.click(screen.getByRole("link", { name: "Today" }));
  await openPlanTheWeek(user);
  act(() => history.back());
  await screen.findByText("Nothing delegated.");

  act(() => history.forward());

  expect(
    await screen.findByRole("button", { name: "Open Plan the week" }),
  ).toBeInTheDocument();
  expect(itemPanel()).not.toBeInTheDocument();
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
  return `/?item=${id}`;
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
  expect(history.location.href).toBe("/items/done");
  expect(history.length).toBe(1);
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
  await renderApp(findLinkedItemSlowly(), linkTo("still-looking"));

  await user.click(screen.getByRole("link", { name: "Deferred" }));

  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
});

test("shows a search made while a linked item is still being found", async () => {
  const user = userEvent.setup();
  await renderApp(findLinkedItemSlowly(), linkTo("still-looking"));

  await user.type(
    screen.getByRole("searchbox", { name: "Search every item" }),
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
  await renderApp(fakeSlateApi(), linkTo("missing"));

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
