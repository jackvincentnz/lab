import {
  describe,
  expect,
  it,
  render,
  screen,
  userEvent,
  vi,
} from "@lab/test-utils";
import type { Item } from "../api";
import { item } from "../test/fakes";
import { TestRouterContext } from "../test/router";
import { ItemPanel } from "./ItemPanel";

type ItemPanelProps = Parameters<typeof ItemPanel>[0];
type ChangeState = Pick<ItemPanelProps, "disabled" | "saving">;

const idle: ChangeState = { disabled: false, saving: false };

function renderPanel(
  panelItem: Item = item({
    name: "Plan the week",
    description: "Before Friday",
  }),
  props: Partial<Pick<ItemPanelProps, "readOnly" | "related">> = {},
) {
  const handlers = {
    onClose: vi.fn<ItemPanelProps["onClose"]>(),
    onRename: vi.fn<ItemPanelProps["onRename"]>(),
    onRenameCancel: vi.fn<ItemPanelProps["onRenameCancel"]>(),
    onDescribe: vi.fn<ItemPanelProps["onDescribe"]>(),
    onDescribeCancel: vi.fn<ItemPanelProps["onDescribeCancel"]>(),
    onSourcesChange: vi.fn<ItemPanelProps["onSourcesChange"]>(),
    onOpenRelated: vi.fn<ItemPanelProps["onOpenRelated"]>(),
    onRelate: vi.fn<ItemPanelProps["onRelate"]>(),
    onUnrelate: vi.fn<ItemPanelProps["onUnrelate"]>(),
    onSourcesChangeCancel: vi.fn<ItemPanelProps["onSourcesChangeCancel"]>(),
    onStatusChange: vi.fn<ItemPanelProps["onStatusChange"]>(),
    onDueDateChange: vi.fn<ItemPanelProps["onDueDateChange"]>(),
    onDelete: vi.fn<ItemPanelProps["onDelete"]>(),
  };
  const panel = (shown: Item, state: ChangeState) => (
    <ItemPanel
      item={shown}
      link={`http://127.0.0.1:5197/items?item=${shown.id}`}
      width={440}
      readOnly={false}
      {...state}
      {...handlers}
      {...props}
    />
  );
  const { rerender } = render(panel(panelItem, idle), {
    wrapper: TestRouterContext,
  });
  return {
    ...handlers,
    disable: () => rerender(panel(panelItem, { ...idle, disabled: true })),
    showItem: (shown: Item) => rerender(panel(shown, idle)),
  };
}

describe("ItemPanel", () => {
  it("shows the item's name and status", () => {
    renderPanel(item({ name: "Plan the week", status: "in_progress" }));

    expect(
      screen.getByRole("heading", { name: "Plan the week" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Status: In progress" }),
    ).toBeInTheDocument();
  });

  it("reports a status change", async () => {
    const user = userEvent.setup();
    const { onStatusChange } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Status: To do" }));
    await user.click(screen.getByRole("menuitem", { name: "Done" }));

    expect(onStatusChange).toHaveBeenCalledWith("done");
  });

  it("reports a due date change", async () => {
    const user = userEvent.setup();
    const { onDueDateChange } = renderPanel(
      item({ name: "Plan the week", dueDate: "2026-12-04" }),
    );

    await user.click(screen.getByRole("button", { name: "Remove due date" }));

    expect(onDueDateChange).toHaveBeenCalledWith(null);
  });

  it("copies a link to the item", async () => {
    const user = userEvent.setup();
    const shown = item({ name: "Plan the week" });
    renderPanel(shown);

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await navigator.clipboard.readText()).toBe(
      `http://127.0.0.1:5197/items?item=${shown.id}`,
    );
    expect(
      screen.getByRole("button", { name: "Link copied" }),
    ).toBeInTheDocument();
  });

  it("offers to copy the link again when it shows another item", async () => {
    const user = userEvent.setup();
    const { showItem } = renderPanel();
    await user.click(screen.getByRole("button", { name: "Copy link" }));

    showItem(item({ name: "Book travel" }));

    expect(
      screen.getByRole("button", { name: "Copy link" }),
    ).toBeInTheDocument();
  });

  it("closes with the close button", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Close details" }));

    expect(onClose).toHaveBeenCalled();
  });

  it("takes focus when it opens", () => {
    renderPanel();

    expect(
      screen.getByRole("complementary", { name: "Item details" }),
    ).toHaveFocus();
  });

  it("closes with Escape", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalled();
  });

  it("stays open when Escape cancels a rename", async () => {
    const user = userEvent.setup();
    const { onClose, onRenameCancel } = renderPanel();
    await user.click(
      screen.getByRole("button", { name: "Rename Plan the week" }),
    );

    await user.type(screen.getByRole("textbox", { name: "Name" }), "{Escape}");

    expect(onRenameCancel).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows the item's description", () => {
    renderPanel(item({ description: "Before Friday" }));

    expect(screen.getByText("Before Friday")).toBeInTheDocument();
  });

  it("stays open when Escape cancels a description edit", async () => {
    const user = userEvent.setup();
    const { onClose, onDescribeCancel } = renderPanel();
    await user.click(screen.getByRole("button", { name: "Edit description" }));

    await user.type(
      screen.getByRole("textbox", { name: "Markdown" }),
      "{Escape}",
    );

    expect(onDescribeCancel).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays open when Escape closes the status menu", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();
    await user.click(screen.getByRole("button", { name: "Status: To do" }));

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays open when Escape closes the due date calendar", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();
    await user.click(screen.getByRole("button", { name: "Due date" }));

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("starts with no rename open when it shows another item", async () => {
    const user = userEvent.setup();
    const { showItem } = renderPanel();
    await user.click(
      screen.getByRole("button", { name: "Rename Plan the week" }),
    );

    showItem(item({ name: "Book travel" }));

    expect(
      screen.queryByRole("textbox", { name: "Name" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Book travel" }),
    ).toBeInTheDocument();
  });

  it("starts with no description edit open when it shows another item", async () => {
    const user = userEvent.setup();
    const { showItem } = renderPanel();
    await user.click(screen.getByRole("button", { name: "Edit description" }));

    showItem(item({ description: "Book the hotel" }));

    expect(
      screen.queryByRole("textbox", { name: "Markdown" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Book the hotel")).toBeInTheDocument();
  });

  it("reports a delete made with the pointer", async () => {
    const user = userEvent.setup();
    const { onDelete } = renderPanel();

    await user.click(
      screen.getByRole("button", { name: "Delete Plan the week" }),
    );

    expect(onDelete).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("reports a delete made with the keyboard", async () => {
    const user = userEvent.setup();
    const { onDelete } = renderPanel();
    screen.getByRole("button", { name: "Delete Plan the week" }).focus();

    await user.keyboard("{Enter}");

    expect(onDelete).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("shows a read-only item without offering a change", () => {
    const relatedItem = item({ name: "Book travel" });
    renderPanel(
      item({
        name: "Plan the week",
        description: "Before Friday",
        sources: [
          {
            id: crypto.randomUUID(),
            kind: "link",
            url: "https://example.com/session",
            label: "Planning session",
          },
        ],
        status: "in_progress",
        dueDate: "2026-12-04",
      }),
      { readOnly: true, related: [relatedItem] },
    );

    const panel = screen.getByRole("complementary", { name: "Item details" });
    expect(panel).toHaveTextContent(
      /In progress.*Plan the week.*Before Friday.*Planning session.*Book travel/,
    );
    expect(
      screen.getByTitle("Due Friday, December 4, 2026"),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button").map((button) => button.ariaLabel),
    ).toEqual(["Copy link", "Close details"]);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("leaves out a read-only item's empty sections", () => {
    renderPanel(item({ name: "Plan the week", description: "" }), {
      readOnly: true,
    });

    expect(
      screen.getAllByRole("heading").map(({ textContent }) => textContent),
    ).toEqual(["Plan the week"]);
  });

  it("does not offer a delete when disabled", () => {
    const { disable } = renderPanel();

    disable();

    expect(
      screen.getByRole("button", { name: "Delete Plan the week" }),
    ).toBeDisabled();
  });
});
