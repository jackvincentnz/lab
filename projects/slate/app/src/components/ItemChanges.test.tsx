import {
  beforeEach,
  describe,
  expect,
  it,
  render,
  screen,
  vi,
} from "@lab/test-utils";
import type { ItemChange } from "../api";
import { ItemChanges } from "./ItemChanges";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 27, 15, 0));
});

function aChange(change: Partial<ItemChange>): ItemChange {
  return {
    id: crypto.randomUUID(),
    at: new Date(2026, 10, 27, 10, 42).toISOString(),
    actor: "user",
    kind: "added",
    changes: {},
    relatedName: null,
    ...change,
  };
}

describe("ItemChanges", () => {
  it("says who changed the item and when", () => {
    const at = new Date(2026, 10, 26, 9, 5);
    render(
      <ItemChanges
        changes={[
          aChange({ actor: "agent", kind: "moved", at: at.toISOString() }),
          aChange({ actor: "user", kind: "added" }),
        ]}
      />,
    );

    expect(screen.getByText("History")).toBeInTheDocument();
    expect(screen.getByText(/An agent moved it/)).toHaveTextContent(
      "· Yesterday 9:05 AM",
    );
    expect(screen.getByText(/You added it/)).toBeInTheDocument();
  });

  it.each([
    ["added", "added it"],
    ["moved", "moved it"],
    ["deleted", "deleted it"],
    ["restored", "restored it"],
  ] as const)("names a %s change", (kind, words) => {
    render(<ItemChanges changes={[aChange({ kind })]} />);

    expect(screen.getByText(new RegExp(`You ${words}`))).toBeInTheDocument();
  });

  it("names every field an update changed in one line", () => {
    render(
      <ItemChanges
        changes={[
          aChange({
            actor: "agent",
            kind: "updated",
            changes: {
              name: { from: "Plan", to: "Plan the week" },
              description: { from: "", to: "Monday first" },
              sources: { from: [], to: [] },
              dueDate: { from: null, to: "2026-12-04" },
              status: { from: "todo", to: "in_progress" },
            },
          }),
        ]}
      />,
    );

    expect(
      screen.getByText(
        `An agent renamed it from “Plan” to “Plan the week”, changed the description, changed the sources, set the due date to Friday, December 4, 2026, and marked it in progress`,
        { exact: false },
      ),
    ).toBeInTheDocument();
  });

  it("says when the due date was removed", () => {
    render(
      <ItemChanges
        changes={[
          aChange({
            kind: "updated",
            changes: { dueDate: { from: "2026-12-04", to: null } },
          }),
        ]}
      />,
    );

    expect(screen.getByText(/You removed the due date/)).toBeInTheDocument();
  });

  it.each([
    ["related", "related to “Book travel”"],
    ["unrelated", "unrelated from “Book travel”"],
  ] as const)("names the other item in a %s change", (kind, words) => {
    render(
      <ItemChanges
        changes={[
          aChange({
            kind,
            changes: { relatedId: crypto.randomUUID() },
            relatedName: "Book travel",
          }),
        ]}
      />,
    );

    expect(screen.getByText(new RegExp(`You ${words}`))).toBeInTheDocument();
  });

  it("shows nothing without changes", () => {
    render(<ItemChanges changes={[]} />);

    expect(screen.queryByText("History")).not.toBeInTheDocument();
  });
});
