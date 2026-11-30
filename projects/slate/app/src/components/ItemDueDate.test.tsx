import {
  describe,
  expect,
  it,
  render,
  screen,
  userEvent,
  vi,
} from "@lab/test-utils";
import { ItemDueDate } from "./ItemDueDate";

function renderDueDate(dueDate: string | null, disabled = false) {
  const onChange = vi.fn<(dueDate: string | null) => void>();
  render(
    <ItemDueDate dueDate={dueDate} disabled={disabled} onChange={onChange} />,
  );
  return onChange;
}

describe("ItemDueDate", () => {
  it("shows the due date", () => {
    renderDueDate("2026-12-04");

    expect(screen.getByRole("button", { name: "Due date" })).toHaveTextContent(
      "Fri, Dec 4, 2026",
    );
  });

  it("offers to add a due date to an item without one", () => {
    renderDueDate(null);

    expect(screen.getByRole("button", { name: "Due date" })).toHaveTextContent(
      "Add due date",
    );
  });

  it("reports the day picked", async () => {
    const user = userEvent.setup();
    const onChange = renderDueDate("2026-12-04");

    await user.click(screen.getByRole("button", { name: "Due date" }));
    await user.click(screen.getByRole("button", { name: "11 December 2026" }));

    expect(onChange).toHaveBeenCalledWith("2026-12-11");
  });

  it("does not report the day already set", async () => {
    const user = userEvent.setup();
    const onChange = renderDueDate("2026-12-04");

    await user.click(screen.getByRole("button", { name: "Due date" }));
    await user.click(screen.getByRole("button", { name: "4 December 2026" }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports a removed due date", async () => {
    const user = userEvent.setup();
    const onChange = renderDueDate("2026-12-04");

    await user.click(screen.getByRole("button", { name: "Remove due date" }));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("does not change the due date when disabled", async () => {
    const user = userEvent.setup();
    renderDueDate("2026-12-04", true);

    await user.click(screen.getByRole("button", { name: "Due date" }));

    expect(
      screen.getByRole("button", { name: "11 December 2026" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Remove due date" }),
    ).toBeDisabled();
  });

  it("keeps the due date focusable when disabled", () => {
    renderDueDate("2026-12-04", true);

    expect(screen.getByRole("button", { name: "Due date" })).toBeEnabled();
  });
});
