import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const width of [360, 1280]) test(`AI connection cards, model menus and inline setup at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const connections = [
    { provider: "gemini", model: "gemini-current", keyHint: "demo", status: "error", lastError: "Quota reached. Try again later.", checkedAt: null },
    { provider: "groq", model: "groq-current", keyHint: "test", status: "ok", lastError: null as string | null, checkedAt: null },
  ];
  const calls: string[] = [];
  let rejectSave = true;
  let rejectTest = true;
  let rejectReorder = false;
  let releaseStatus!: () => void;
  let statusGate: Promise<void> | null = new Promise((resolve) => { releaseStatus = resolve; });
  let releaseModels!: () => void;
  const modelsGate = new Promise<void>((resolve) => { releaseModels = resolve; });
  await page.route("**/tokens", async (route) => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    // Mock the existing server-action boundary; no keys, paid calls or database writes leave this browser.
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    const args = JSON.parse(route.request().postData() || "[]");
    let result: unknown;
    if (name === "getAiStatus") { if (statusGate) await statusGate; result = { connected: true, status: "ok", connections }; }
    else if (name === "listAiModels") { await modelsGate; result = [`${args[0]}-current`, `${args[0]}-next`]; }
    else if (name === "setAiModel") { connections.find((c) => c.provider === args[0])!.model = args[1]; result = { ok: true }; }
    else if (name === "testAi") {
      if (rejectTest) result = { error: "Provider unavailable" };
      else { connections.find((c) => c.provider === args[0])!.status = "ok"; result = { ok: true }; }
    }
    else if (name === "reorderAiConnections") {
      if (rejectReorder) result = { error: "Couldn't save the order. Try again." };
      else { const ordered = args[0].map((provider: string) => connections.find((c) => c.provider === provider)); connections.splice(0, connections.length, ...ordered); result = { ok: true }; }
    }
    else if (name === "disconnectAi") { connections.splice(connections.findIndex((c) => c.provider === args[0]), 1); result = { ok: true }; }
    else if (name === "connectWithKey") {
      if (rejectSave) result = { error: "That key wasn't accepted." };
      else { connections.push({ provider: args[0], model: "new-model", keyHint: "demo", status: "ok", lastError: null, checkedAt: null }); result = { models: ["new-model"], model: "new-model" }; }
    } else return route.continue();
    calls.push(name);
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  await page.goto("/tokens#workspace");
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings).toHaveCSS("backdrop-filter", "blur(20px) saturate(1.1)");
  await expect(settings.getByRole("heading", { name: "Settings", exact: true })).toHaveCSS("font-family", /Inter/);
  await expect(settings.getByRole("heading", { name: "Settings", exact: true })).toHaveCSS("font-weight", "550");
  await expect(settings.getByRole("radiogroup", { name: "Appearance" })).toHaveCount(0);
  const headingBox = (await settings.getByRole("heading", { name: "Settings", exact: true }).boundingBox())!;
  const closeBox = (await settings.getByRole("button", { name: "Close", exact: true }).boundingBox())!;
  expect(Math.abs(headingBox.y + headingBox.height / 2 - closeBox.y - closeBox.height / 2)).toBeLessThan(2);
  if (width > 600) expect((await settings.boundingBox())!.width).toBe(576);
  await expect(settings.getByRole("heading", { name: "AI tagging and search" })).toBeVisible();
  await expect(settings.getByRole("switch", { name: "Background motion", exact: true })).toHaveAccessibleDescription("Animates the empty canvas and the glows around the toolbar and Add button. Turn off to keep these effects still.");
  await settings.getByText("Advanced: use your own AI key", { exact: true }).click();
  await expect(settings.getByText(/Pandora tries these in order/)).toBeVisible();
  const loader = settings.locator('[data-loader="breathe"]');
  await expect(loader).toBeVisible();
  await expect(loader.locator(".breathe-petal")).toHaveCount(6);
  await expect(loader.locator(".breathe-petal").first()).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(loader.locator(".breathe-petal").first()).not.toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(settings).toHaveCSS("opacity", "1");
  await page.screenshot({ path: test.info().outputPath(`ai-loading-${width}.png`) });
  statusGate = null;
  releaseStatus();
  const list = settings.getByRole("list", { name: "AI connections" });
  const gemini = list.getByRole("listitem", { name: "Gemini connection" });
  await expect(gemini.getByText("Out of credits", { exact: true })).toBeVisible();
  await expect(gemini.getByText("Quota reached. Try again later.", { exact: true })).toHaveCount(0);
  await expect(list.getByText("Active", { exact: true })).toBeVisible();
  await expect(gemini.getByRole("combobox", { name: "Gemini model" })).toHaveText("gemini-current");
  expect(calls).not.toContain("listAiModels");
  await gemini.getByRole("combobox", { name: "Gemini model" }).click();
  await expect(page.getByText("Loading models…", { exact: true })).toBeVisible();
  await expect(page.getByRole("listbox").locator('[data-loader="breathe"]')).toBeVisible();
  releaseModels();
  await page.getByRole("option", { name: "gemini-next", exact: true }).click();
  await expect(gemini.getByRole("combobox")).toHaveText("gemini-next");
  await gemini.getByRole("button", { name: "Test Gemini" }).click();
  await expect(gemini.getByRole("status", { name: "Gemini test result" })).toHaveText("Test failed. Check this connection's status.");
  await settings.screenshot({ path: `test-results/ai-test-inline-${width}.png` });
  await expect(settings.getByRole("status", { name: "AI connection update" })).toHaveCount(0);
  rejectTest = false;
  await gemini.getByRole("button", { name: "Test Gemini" }).click();
  await expect(gemini.getByRole("status", { name: "Gemini test result" })).toHaveText("Connection works.");
  await expect(gemini.getByText("Active", { exact: true })).toBeVisible();
  await expect(gemini.getByRole("button", { name: "Remove Gemini" }).locator("svg")).toBeVisible();
  await settings.getByRole("button", { name: "Add new", exact: true }).click();
  const draft = list.getByRole("form", { name: "Add AI connection" });
  await expect(draft).toBeVisible();
  await expect(draft.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await draft.getByRole("combobox", { name: "Provider" }).click();
  await page.getByRole("option", { name: "Anthropic", exact: true }).click();
  await draft.getByLabel("API key", { exact: true }).fill("fake-key-for-browser-fixture");
  await draft.getByRole("button", { name: "Save", exact: true }).click();
  await expect(settings.getByRole("status", { name: "AI connection update" })).toHaveText("That key wasn't accepted.");
  await expect(draft.getByLabel("API key", { exact: true })).toHaveValue("fake-key-for-browser-fixture");
  rejectSave = false;
  await draft.getByRole("button", { name: "Save", exact: true }).click();
  await expect(draft).toHaveCount(0);
  await expect(list.getByRole("listitem", { name: "Anthropic connection" })).toBeVisible();
  const groqHandle = list.getByRole("button", { name: "Reorder Groq" });
  await groqHandle.focus();
  await groqHandle.press("ArrowUp");
  await expect.poll(() => calls.includes("reorderAiConnections")).toBe(true);
  await expect(list.getByRole("listitem").first()).toHaveAttribute("aria-label", "Groq connection");
  await expect(groqHandle).toBeEnabled();
  expect(calls).toContain("reorderAiConnections");
  await expect(settings.getByText(/moved up|order saved/i)).toHaveCount(0);
  rejectReorder = true;
  await groqHandle.focus();
  await groqHandle.press("ArrowDown");
  await expect(settings.getByRole("status", { name: "AI connection update" })).toContainText("Couldn't save the order");
  await expect(list.getByRole("listitem").first()).toHaveAttribute("aria-label", "Groq connection");
  rejectReorder = false;
  await expect(groqHandle).toBeEnabled();
  await settings.evaluate((el) => { el.scrollTop = 0; });
  const geminiHandle = list.getByRole("button", { name: "Reorder Gemini" });
  await geminiHandle.scrollIntoViewIfNeeded();
  const source = (await geminiHandle.boundingBox())!, target = (await groqHandle.boundingBox())!;
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2 - 8);
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(list.getByRole("listitem").first()).toHaveAttribute("aria-label", "Gemini connection");
  await expect(groqHandle).toBeEnabled();
  await groqHandle.press("ArrowUp");
  await expect(list.getByRole("listitem").first()).toHaveAttribute("aria-label", "Groq connection");
  await list.getByRole("button", { name: "Remove Anthropic" }).click();
  await expect(list.getByRole("listitem", { name: "Anthropic connection" })).toHaveCount(0);
  await settings.getByRole("button", { name: "Add new", exact: true }).click();
  await draft.getByLabel("API key", { exact: true }).fill("cancel-this-draft");
  await draft.getByRole("button", { name: "Cancel", exact: true }).click();
  await settings.getByRole("button", { name: "Add new", exact: true }).click();
  await expect(draft.getByLabel("API key", { exact: true })).toHaveValue("");
  await draft.getByRole("button", { name: "Cancel", exact: true }).click();
  const bounds = (await settings.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
  await page.screenshot({ path: test.info().outputPath(`ai-settings-${width}.png`) });
  await settings.getByRole("button", { name: "Close", exact: true }).click();
  statusGate = new Promise((resolve) => { releaseStatus = resolve; });
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  await expect(settings.locator("details")).not.toHaveAttribute("open");
  await settings.locator("summary").click();
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByText("Connecting", { exact: true })).toHaveCount(2);
  await expect(gemini.getByRole("combobox")).toHaveText("gemini-next");
  await expect(gemini.getByRole("button", { name: "Test Gemini" })).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath(`ai-reconnecting-${width}.png`) });
  statusGate = null;
  releaseStatus();
  await expect(list.getByText("Connecting", { exact: true })).toHaveCount(0);
  await expect(list.getByText("Active", { exact: true })).toHaveCount(2);
});
