import { describe, expect, it, render, screen } from "@lab/test-utils";
import { DueBadge } from "./DueBadge";

const now = new Date(2026, 10, 27, 15);

describe("DueBadge", () => {
  it("shows how long is left until the due date", () => {
    render(<DueBadge dueDate="2026-11-30" now={now} />);

    expect(screen.getByText("3 days left")).toBeInTheDocument();
  });

  it.each([
    ["2026-11-26", "red"],
    ["2026-11-27", "orange"],
    ["2026-11-28", "gray"],
    ["2026-12-25", "gray"],
  ])("colours a badge for %s %s", (dueDate, color) => {
    render(<DueBadge dueDate={dueDate} now={now} />);

    expect(
      screen.getByTitle(/^Due /).style.getPropertyValue("--badge-bg"),
    ).toBe(`var(--mantine-color-${color}-light)`);
  });

  it("names the due date in full on hover", () => {
    render(<DueBadge dueDate="2026-11-30" now={now} />);

    expect(
      screen.getByTitle("Due Monday, November 30, 2026"),
    ).toBeInTheDocument();
  });
});
