import { describe, expect, it } from "vitest";
import { addItemInput, updateItemInput } from "./item.js";

describe("addItemInput", () => {
  it("trims the name", () => {
    const input = addItemInput.parse({ name: "  Plan  " });

    expect(input).toEqual({
      name: "Plan",
      description: "",
      dueDate: null,
      sources: [],
    });
  });

  it("keeps a due date", () => {
    const input = addItemInput.parse({ name: "Plan", dueDate: "2026-12-04" });

    expect(input.dueDate).toBe("2026-12-04");
  });

  it.each(["2026-12-4", "4 December 2026", "2026-02-30", "2026-12-04T09:00"])(
    "rejects the due date %j",
    (dueDate) => {
      const result = addItemInput.safeParse({ name: "Plan", dueDate });

      expect(result.error?.issues[0]?.message).toBe(
        "Give a due date as YYYY-MM-DD",
      );
    },
  );

  it("trims the end of the description", () => {
    const input = addItemInput.parse({
      name: "Plan",
      description: "    npm test\n\n",
    });

    expect(input.description).toBe("    npm test");
  });

  it("treats a description of only whitespace as none", () => {
    const input = addItemInput.parse({ name: "Plan", description: " \n " });

    expect(input.description).toBe("");
  });

  it.each([
    "See [the RFC](https://example.com/rfc)",
    "Back in [the session](claude://claude.ai/epitaxy/local_1)",
    "From [the daily note](obsidian://open?vault=notes&file=daily%2F2026-11-27)",
    "Docs at www.example.com, ask ops@example.com or chat at xmpp:ops@example.com",
    "Plan in [the notes](notes/plan.md)",
    "Make a note with `obsidian://new?file=Inbox`",
  ])("accepts the description %j", (description) => {
    const input = addItemInput.parse({ name: "Plan", description });

    expect(input.description).toBe(description);
  });

  it.each([
    ["Write [a note](obsidian://new?file=Inbox)", "obsidian://new?file=Inbox"],
    ["Write <obsidian://new?file=Inbox>", "obsidian://new?file=Inbox"],
    [
      "Write [a note](obsidian://new@open?file=Inbox)",
      "obsidian://new@open?file=Inbox",
    ],
    [
      "Open [the file][file]\n\n[file]: vscode://file/plan.md",
      "vscode://file/plan.md",
    ],
  ])("rejects the description %j", (description, link) => {
    const result = addItemInput.safeParse({ name: "Plan", description });

    expect(result.error?.issues[0]?.message).toBe(
      `Give a description whose links Slate opens: web, email, claude:// or obsidian://open links. Put ${link} in backticks, without link brackets, to keep it as text`,
    );
  });

  it("trims the source's link and label", () => {
    const input = addItemInput.parse({
      name: "Plan",
      sources: [
        {
          kind: "link",
          url: " https://example.com/plan ",
          label: " Planning doc ",
        },
      ],
    });

    expect(input.sources).toEqual([
      {
        kind: "link",
        url: "https://example.com/plan",
        label: "Planning doc",
      },
    ]);
  });

  it.each([
    "http://example.com/plan",
    "javascript:alert(1)",
    "file:///etc/hosts",
    "example.com/plan",
  ])("rejects a source link that is not https: %s", (url) => {
    const result = addItemInput.safeParse({
      name: "Plan",
      sources: [{ kind: "link", url, label: "Plan" }],
    });

    expect(result.error?.issues[0]?.message).toBe(
      "Give a link that starts with https://",
    );
  });

  it("rejects a source with a blank label", () => {
    const result = addItemInput.safeParse({
      name: "Plan",
      sources: [{ kind: "link", url: "https://example.com/plan", label: " " }],
    });

    expect(result.error?.issues[0]?.message).toBe(
      "Give the link a label that is not blank",
    );
  });

  it.each(["notes/TODO.md:12", "claude://claude.ai/chat/plan", "Standup"])(
    "keeps a reference source exactly as given, trimmed: %s",
    (text) => {
      const input = addItemInput.parse({
        name: "Plan",
        sources: [{ kind: "reference", text: ` ${text} `, label: " Notes " }],
      });

      expect(input.sources).toEqual([
        { kind: "reference", text, label: "Notes" },
      ]);
    },
  );

  it.each([
    [" ", "Give a reference that is not blank"],
    ["a".repeat(1001), "Give a reference of at most 1000 characters"],
    ["notes/TODO.md\nnotes/plan.md", "Give a reference on one line"],
  ])("rejects the reference %j", (text, message) => {
    const result = addItemInput.safeParse({
      name: "Plan",
      sources: [{ kind: "reference", text, label: "Notes" }],
    });

    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("accepts a reference of 1000 characters", () => {
    const result = addItemInput.safeParse({
      name: "Plan",
      sources: [{ kind: "reference", text: "a".repeat(1000), label: "Notes" }],
    });

    expect(result.success).toBe(true);
  });

  it("rejects a reference with a blank label", () => {
    const result = addItemInput.safeParse({
      name: "Plan",
      sources: [{ kind: "reference", text: "notes/TODO.md", label: " " }],
    });

    expect(result.error?.issues[0]?.message).toBe(
      "Give the reference a label that is not blank",
    );
  });

  it("rejects a source of an unknown kind", () => {
    const result = addItemInput.safeParse({
      name: "Plan",
      sources: [{ kind: "note", text: "From the standup" }],
    });

    expect(result.success).toBe(false);
  });

  it("rejects a blank name", () => {
    const result = addItemInput.safeParse({ name: "   " });

    expect(result.error?.issues[0]?.message).toBe(
      "Give a name that is not blank",
    );
  });
});

describe("updateItemInput", () => {
  const updatedAt = "2026-11-21T09:00:00.000Z";

  it("rejects an update that changes nothing", () => {
    const result = updateItemInput.safeParse({
      id: crypto.randomUUID(),
      updatedAt,
    });

    expect(result.error?.issues[0]?.message).toBe(
      "Give a name, a description, a due date, sources to add, remove or replace, or a status to change",
    );
  });

  it("rejects an update without the updatedAt it was made from", () => {
    const result = updateItemInput.safeParse({
      id: crypto.randomUUID(),
      name: "Plan",
    });

    expect(result.error?.issues[0]?.message).toBe(
      "Give the item's updatedAt from list_items or the last tool that returned the item",
    );
  });

  it("accepts an update that changes only the description", () => {
    const result = updateItemInput.safeParse({
      id: crypto.randomUUID(),
      description: "",
      updatedAt,
    });

    expect(result.success).toBe(true);
  });

  it("accepts an update that only removes the due date", () => {
    const result = updateItemInput.safeParse({
      id: crypto.randomUUID(),
      dueDate: null,
      updatedAt,
    });

    expect(result.success).toBe(true);
  });

  it("accepts an update that only removes a source", () => {
    const result = updateItemInput.safeParse({
      id: crypto.randomUUID(),
      removeSources: [crypto.randomUUID()],
      updatedAt,
    });

    expect(result.success).toBe(true);
  });

  it("rejects a replacement that is not a valid source", () => {
    const result = updateItemInput.safeParse({
      id: crypto.randomUUID(),
      replaceSource: {
        id: crypto.randomUUID(),
        to: { kind: "link", url: "http://example.com/plan", label: "Plan" },
      },
      updatedAt,
    });

    expect(result.error?.issues[0]?.message).toBe(
      "Give a link that starts with https://",
    );
  });

  it("rejects a source to remove that is not an id", () => {
    const result = updateItemInput.safeParse({
      id: crypto.randomUUID(),
      removeSources: ["https://example.com/plan"],
      updatedAt,
    });

    expect(result.success).toBe(false);
  });

  it("rejects an unknown status", () => {
    const result = updateItemInput.safeParse({
      id: crypto.randomUUID(),
      status: "blocked",
      updatedAt,
    });

    expect(result.success).toBe(false);
  });
});
