import { expect, test } from "./fixtures";

test("serves the web UI from the service without Node access", async ({
  window,
}) => {
  const nodeType = await window.evaluate(() => typeof process);

  await expect(window.getByRole("heading", { name: "Slate" })).toBeVisible();
  expect(nodeType).toBe("undefined");
});

test("shows the logo in the header", async ({ window }) => {
  const logo = window.locator("header img");

  await expect
    .poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});

test("lists an item added in the web UI", async ({ window }) => {
  const items = window
    .getByRole("list", { name: "Next" })
    .getByRole("listitem");

  const name = window.getByRole("textbox", { name: "New item" });
  await name.fill("Plan the week");
  await name.press("Enter");

  await expect(items).toHaveCount(1);
  await expect(items).toContainText("Plan the week");
});

test("goes back and forward between an open item and the list", async ({
  window,
}) => {
  const name = window.getByRole("textbox", { name: "New item" });
  await name.fill("Plan the week");
  await name.press("Enter");
  const details = window.getByRole("complementary", { name: "Item details" });
  await window.getByText("Plan the week").click();
  await expect(details).toBeVisible();

  await window.getByRole("button", { name: "Back" }).click();
  await expect(details).toBeHidden();
  await window.getByRole("button", { name: "Forward" }).click();

  await expect(details).toBeVisible();
});

test("stops every process it started on quit", async ({ slate }) => {
  const main = slate.process();
  const processes = await slate.evaluate(({ app }) => app.getAppMetrics());

  await slate.close();

  expect(processes).toContainEqual(
    expect.objectContaining({ type: "Utility", name: "Slate service" }),
  );
  expect(main.exitCode).toBe(0);
  // On Linux, Chromium's GPU helper can outlive the main process for a moment, and Node cannot wait
  // for processes it did not start.
  await expect
    .poll(() => processes.filter(({ pid }) => isRunning(pid)))
    .toEqual([]);
});

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

for (const { text, label, opens } of [
  {
    text: "claude://example/session",
    label: "Claude Desktop session",
    opens: "claude://example/session",
  },
  {
    text: "/notes/daily/2026-11-27.md",
    label: "Daily note",
    opens: "obsidian://open?path=%2Fnotes%2Fdaily%2F2026-11-27.md",
  },
]) {
  test(`opens the ${label} reference outside the app when its label is clicked`, async ({
    slate,
    window,
  }) => {
    await slate.evaluate(({ shell }) => {
      const opened: string[] = [];
      Object.assign(globalThis, { opened });
      shell.openExternal = async (url) => {
        opened.push(url);
      };
    });
    await addItem(window.url(), {
      name: "Pick up the work",
      sources: [{ kind: "reference", text, label }],
    });

    await window.getByText("Pick up the work").click();
    await window.getByRole("link", { name: label }).click();

    await expect
      .poll(() =>
        slate.evaluate(() => (globalThis as { opened?: string[] }).opened),
      )
      .toEqual([opens]);
    expect(slate.windows()).toHaveLength(1);
  });
}

async function addItem(serviceUrl: string, item: object): Promise<void> {
  const response = await fetch(new URL("/mcp", serviceUrl), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "add_item", arguments: item },
    }),
  });
  const { result } = (await response.json()) as {
    result: { isError?: boolean };
  };
  expect(result.isError).toBeUndefined();
}
