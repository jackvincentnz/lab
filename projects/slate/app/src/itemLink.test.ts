import { describe, expect, it } from "@lab/test-utils";
import { itemLink } from "./itemLink";
import { item } from "./test/fakes";

describe("itemLink", () => {
  it("links to an item by its id", () => {
    const linked = item({ name: "Plan the week" });

    const link = itemLink(linked);

    expect(link).toBe(`${window.location.origin}/items?item=${linked.id}`);
  });
});
