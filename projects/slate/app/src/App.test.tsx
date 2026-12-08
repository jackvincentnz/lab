import {
  act,
  afterEach,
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
import type { ItemStatus } from "./api";
import { App } from "./App";
import { fakeSlateApi, item, withSlateApi } from "./test/fakes";

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

test("shows the app name above the list", async () => {
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });

  expect(screen.getByRole("heading", { name: "Slate" })).toBeInTheDocument();
  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
});

test("offers the views in order, starting on Today", () => {
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });

  const views = within(screen.getByRole("navigation", { name: "Views" }));
  expect(views.getAllByRole("button").map((view) => view.textContent)).toEqual([
    "Today",
    "Delegated",
    "Deferred",
    "Done",
    "Won't do",
    "Deleted",
  ]);
  expect(views.getByRole("button", { name: "Today" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("shows the view chosen in the sidebar", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  render(<App />, { wrapper: withSlateApi(api) });
  api.listItems.mockResolvedValue([
    item({ name: "Order monitors", status: "delegated" }),
  ]);

  await user.click(screen.getByRole("button", { name: "Delegated" }));

  expect(await screen.findByText("Order monitors")).toBeInTheDocument();
  expect(api.listItems).toHaveBeenLastCalledWith({ statuses: ["delegated"] });
  expect(screen.getByRole("button", { name: "Delegated" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

// The menu button shows only on a narrow window, and a hidden element has no accessible name.
function menuButton(label: string) {
  return screen.getByLabelText(label);
}

test("closes the views on a narrow window once a view is chosen", async () => {
  const user = userEvent.setup();
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });
  fireEvent.click(menuButton("Show views"));

  await user.click(screen.getByRole("button", { name: "Done" }));

  expect(menuButton("Show views")).toBeInTheDocument();
});

test("offers to hide the views on a narrow window while they show", () => {
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });

  fireEvent.click(menuButton("Show views"));

  expect(menuButton("Hide views")).toBeInTheDocument();
});

async function openItemToDelete(user: ReturnType<typeof userEvent.setup>) {
  const deleted = item({ name: "Plan the week" });
  const api = fakeSlateApi([deleted]);
  api.deleteItem.mockResolvedValue(deleted);
  render(<App />, { wrapper: withSlateApi(api) });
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

  await user.click(screen.getByRole("button", { name: "Deleted" }));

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
  render(<App />, { wrapper: withSlateApi(api) });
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
  render(<App />, { wrapper: withSlateApi(api) });
  await user.click(screen.getByRole("button", { name: "Deferred" }));
  const search = screen.getByRole("searchbox", { name: "Search every item" });
  await user.type(search, "domain");
  await screen.findByText("No items match “domain”.");

  await user.keyboard("{Escape}");

  expect(search).toHaveValue("");
  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
});

test("returns to the open view when the search is cleared with its button", async () => {
  const user = userEvent.setup();
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });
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
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });
  const search = screen.getByRole("searchbox", { name: "Search every item" });
  await user.type(search, "domain");
  await screen.findByText(/No items match/);

  await user.click(screen.getByRole("button", { name: "Delegated" }));

  expect(search).toHaveValue("");
  expect(await screen.findByText("Nothing delegated.")).toBeInTheDocument();
});

test("focuses the search with Command K", async () => {
  const user = userEvent.setup();
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });

  await user.keyboard("{Meta>}k{/Meta}");

  expect(
    screen.getByRole("searchbox", { name: "Search every item" }),
  ).toHaveFocus();
});

test("shows the view, not the last results, while a new search waits", async () => {
  const user = userEvent.setup();
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });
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
  render(<App />, { wrapper: withSlateApi(api) });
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
  render(<App />, {
    wrapper: withSlateApi(fakeSlateApi([item({ name: "Plan the week" })])),
  });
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
  render(<App />, {
    wrapper: withSlateApi(fakeSlateApi([item({ name: "Plan the week" })])),
  });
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
  render(<App />, {
    wrapper: withSlateApi(fakeSlateApi([item({ name: "Plan the week" })])),
  });
  await openPlanTheWeek(user);

  await user.click(screen.getByRole("button", { name: "Today" }));

  expect(itemPanel()).toBeInTheDocument();
});

test("closes the open item when another view is chosen", async () => {
  const user = userEvent.setup();
  render(<App />, {
    wrapper: withSlateApi(fakeSlateApi([item({ name: "Plan the week" })])),
  });
  await openPlanTheWeek(user);

  await user.click(screen.getByRole("button", { name: "Delegated" }));

  await screen.findByRole("heading", { name: "Delegated" });
  expect(itemPanel()).not.toBeInTheDocument();
});

test("focuses the search with Command K from another text box", async () => {
  const user = userEvent.setup();
  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });
  await user.click(screen.getByRole("textbox", { name: "New item" }));

  await user.keyboard("{Meta>}k{/Meta}");

  expect(
    screen.getByRole("searchbox", { name: "Search every item" }),
  ).toHaveFocus();
});

function openLink(id: string) {
  window.history.replaceState(null, "", `/?item=${id}`);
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
  openLink(linked.id);

  render(<App />, { wrapper: withSlateApi(api) });

  const panel = await screen.findByRole("complementary", {
    name: "Item details",
  });
  expect(
    within(panel).getByRole("heading", { name: "Order monitors" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: view })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

function findLinkedItemSlowly() {
  const api = fakeSlateApi();
  api.listItems.mockImplementation((input) =>
    input?.statuses?.length === 6 && !input.deleted && !input.search
      ? new Promise(() => undefined)
      : Promise.resolve([]),
  );
  openLink("still-looking");
  return api;
}

test("shows the view chosen while a linked item is still being found", async () => {
  const user = userEvent.setup();
  render(<App />, { wrapper: withSlateApi(findLinkedItemSlowly()) });

  await user.click(screen.getByRole("button", { name: "Deferred" }));

  expect(await screen.findByText("Nothing deferred.")).toBeInTheDocument();
});

test("shows a search made while a linked item is still being found", async () => {
  const user = userEvent.setup();
  render(<App />, { wrapper: withSlateApi(findLinkedItemSlowly()) });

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
  openLink(linked.id);

  render(<App />, { wrapper: withSlateApi(api) });

  expect(
    await screen.findByRole("complementary", { name: "Item details" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Deleted" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("starts on Today when a linked item is not found", async () => {
  openLink("missing");

  render(<App />, { wrapper: withSlateApi(fakeSlateApi()) });

  expect(
    await screen.findByText(/Nothing on your slate yet/),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Today" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    screen.queryByRole("complementary", { name: "Item details" }),
  ).not.toBeInTheDocument();
});

test("warns at the work in progress limit saved in Settings", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi(
    Array.from({ length: 5 }, () => item({ status: "in_progress" })),
  );
  api.updateSettings.mockResolvedValue({ inProgressLimit: 4 });
  render(<App />, { wrapper: withSlateApi(api) });
  await screen.findByText("Over your limit of 3");
  api.getSettings.mockResolvedValue({ inProgressLimit: 4 });

  await user.click(screen.getByRole("button", { name: "Settings" }));
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  const limit = within(settings).getByRole("textbox", {
    name: "Work in progress limit",
  });
  await user.clear(limit);
  await user.type(limit, "4");
  await user.click(within(settings).getByRole("button", { name: "Save" }));

  expect(api.updateSettings).toHaveBeenCalledWith({ inProgressLimit: 4 });
  expect(await screen.findByText("Over your limit of 4")).toBeInTheDocument();
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Settings" }),
    ).not.toBeInTheDocument(),
  );
});

test("keeps Settings open when the change cannot be saved", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  api.updateSettings.mockRejectedValue(new Error("The service stopped"));
  render(<App />, { wrapper: withSlateApi(api) });

  await user.click(screen.getByRole("button", { name: "Settings" }));
  const settings = await screen.findByRole("dialog", { name: "Settings" });
  await user.click(
    await within(settings).findByRole("button", { name: "Save" }),
  );

  expect(
    await within(settings).findByText("Could not save your settings"),
  ).toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
});

test("shows Settings loading until the settings arrive", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  api.getSettings.mockReturnValue(new Promise(() => undefined));
  render(<App />, { wrapper: withSlateApi(api) });

  await user.click(screen.getByRole("button", { name: "Settings" }));

  const settings = await screen.findByRole("dialog", { name: "Settings" });
  expect(
    within(settings).getByLabelText("Loading your settings"),
  ).toBeInTheDocument();
});

test("says when the settings cannot be loaded", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  api.getSettings.mockRejectedValue(new Error("The service stopped"));
  render(<App />, { wrapper: withSlateApi(api) });

  await user.click(screen.getByRole("button", { name: "Settings" }));

  const settings = await screen.findByRole("dialog", { name: "Settings" });
  expect(
    await within(settings).findByText("Could not load your settings"),
  ).toBeInTheDocument();
});

test("closes Settings on Escape without saving", async () => {
  const user = userEvent.setup();
  const api = fakeSlateApi();
  render(<App />, { wrapper: withSlateApi(api) });
  await user.click(screen.getByRole("button", { name: "Settings" }));
  await screen.findByRole("textbox", { name: "Work in progress limit" });

  await user.keyboard("8{Escape}");

  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Settings" }),
    ).not.toBeInTheDocument(),
  );
  expect(api.updateSettings).not.toHaveBeenCalled();
});
