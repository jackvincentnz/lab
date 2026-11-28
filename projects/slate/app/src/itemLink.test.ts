import { afterEach, describe, expect, it } from "@lab/test-utils";
import { itemLink, linkedItemId } from "./itemLink";
import { item } from "./test/fakes";

describe("itemLink", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("links to an item that the link opens", () => {
    const linked = item({ name: "Plan the week" });

    window.history.replaceState(null, "", itemLink(linked));

    expect(linkedItemId()).toBe(linked.id);
  });

  it("finds no linked item without a link", () => {
    expect(linkedItemId()).toBeUndefined();
  });
});
