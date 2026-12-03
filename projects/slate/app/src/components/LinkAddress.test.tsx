import {
  describe,
  expect,
  it,
  render,
  screen,
  userEvent,
} from "@lab/test-utils";
import { LinkAddress } from "./LinkAddress";

function renderLinks() {
  render(
    <>
      <a href="obsidian://open?path=%2FUsers%2Fexample%2FMy%20Notes%2Fplan.md">
        Plan
      </a>
      <a href="">Blocked</a>
      <a href="https://good.example%2F@evil.example/">Docs</a>
      <a href="obsidian://open?vault=a%26file%3Db">Vault</a>
      <a href="obsidian://open?file=x%20%C2%B7%20path%3A%20%2Fgood.md">File</a>
      <a href="obsidian://open?vault=notes&file=C++">Plus</a>
      <a href="https://example.com/invoice%CD%8F.pdf">Invoice</a>
      <a href="obsidian://open?file=x%20%CE%87%20path%3A%20%2Fgood.md">
        Teleia
      </a>
      <p>Not a link</p>
      <LinkAddress />
    </>,
  );
}

const address = "obsidian://open · path: /Users/example/My Notes/plan.md";

describe("LinkAddress", () => {
  it("shows where a link goes while the pointer is over it", async () => {
    const user = userEvent.setup();
    renderLinks();

    await user.hover(screen.getByText("Plan"));

    expect(screen.getByText(address)).toBeInTheDocument();
  });

  it("hides the address when the pointer moves off the link", async () => {
    const user = userEvent.setup();
    renderLinks();
    await user.hover(screen.getByText("Plan"));

    await user.hover(screen.getByText("Not a link"));

    expect(screen.queryByText(address)).not.toBeInTheDocument();
  });

  it("shows where a link with focus goes", async () => {
    const user = userEvent.setup();
    renderLinks();

    await user.tab();

    expect(screen.getByText(address)).toBeInTheDocument();
  });

  it.each([
    ["Docs", "https://evil.example/"],
    ["Vault", "obsidian://open · vault: a&file=b"],
    ["File", "obsidian://open · file: x %C2%B7 path: /good.md"],
    ["Plus", "obsidian://open · vault: notes · file: C++"],
    ["Invoice", "https://example.com/invoice%CD%8F.pdf"],
    ["Teleia", "obsidian://open · file: x %CE%87 path: /good.md"],
  ])("shows where the %s link really goes", async (name, shown) => {
    const user = userEvent.setup();
    renderLinks();

    await user.hover(screen.getByText(name));

    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it("shows no address for a link that goes nowhere", async () => {
    const user = userEvent.setup();
    renderLinks();
    await user.hover(screen.getByText("Plan"));

    await user.hover(screen.getByText("Blocked"));

    expect(screen.queryByText(address)).not.toBeInTheDocument();
  });
});
