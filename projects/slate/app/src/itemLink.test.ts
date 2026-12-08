import { describe, expect, it } from "@lab/test-utils";
import { itemLink, linkedItemId } from "./itemLink";
import { item } from "./test/fakes";

describe("itemLink", () => {
  it("links to an item that the link opens", () => {
    const linked = item({ name: "Plan the week" });

    const link = new URL(itemLink(linked));

    expect(linkedItemId(link.search)).toBe(linked.id);
  });

  it("finds no linked item without a link", () => {
    expect(linkedItemId("")).toBeUndefined();
  });
});
