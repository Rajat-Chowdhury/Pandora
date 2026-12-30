import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const width of [360, 1280]) test(`AI connection cards, model menus and inline setup at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const connections = [
    { provider: "gemini", model: "gemini-legacy-saved", keyHint: "demo", status: "error", lastError: "Quota reached. Try again later.", checkedAt: null },
    { provider: "groq", model: "groq-current", keyHint: "test", status: "ok", lastError: null as string | null, checkedAt: null },
  ];
  const calls: string[] = [];
  let rejectSave = true;
  let rejectTest = true;
  let rejectSelection = false;
  let selected = "gemini";
  let releaseStatus!: () => void;
  let statusGate: Promise<void> | null = new Promise((resolve) => { releaseStatus = resolve; });
  let releaseModels!: () => void;
  const modelsGate = new Promise<void>((resolve) => { releaseModels = resolve; });
  await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async (route) => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    // Mock the existing server-action boundary; no keys, paid calls or database writes leave this browser.
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    const args = JSON.parse(route.request().postData() || "[]");
    let result: unknown;
    if (name === "getAiStatus") { if (statusGate) await statusGate; result = { connected: true, status: "ok", connections, selected }; }
    else if (name === "listAiModels") { await modelsGate; result = [`${args[0]}-current`, `${args[0]}-next`, ...Array.from({ length: 40 }, (_, index) => `${args[0]}-sample-${index}`)]; }
    else if (name === "setAiModel") { connections.find((c) => c.provider === args[0])!.model = args[1]; result = { ok: true }; }
    else if (name === "testAi") {
      if (rejectTest) result = { error: "Provider unavailable" };
      else { connections.find((c) => c.provider === args[0])!.status = "ok"; result = { ok: true }; }
    }
    else if (name === "selectAi") {
      if (rejectSelection) result = { error: "Couldn't select this AI. Try again." };
      else { selected = args[0]; result = { ok: true }; }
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
  const aiSection = settings.getByRole("region", { name: "AI tagging and search", exact: true });
  await expect(aiSection).toHaveCSS("border-top-width", "0px");
  await expect(aiSection).toHaveCSS("padding", "0px");
  await expect(settings.getByRole("switch", { name: "Background motion", exact: true })).toHaveCount(0);
  await settings.getByText("Advanced: use your own AI key", { exact: true }).click();
  await expect(settings.getByText(/Choose one AI to use/)).toBeVisible();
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
  await expect(settings.locator("details")).toHaveAttribute("open");
  const pandoraCard = settings.getByRole("radio", { name: "Pandora AI", exact: true }).locator("xpath=../..").locator("..");
  await expect(gemini).toHaveCSS("border-color", "rgb(18, 121, 230)");
  await expect(pandoraCard).not.toHaveCSS("border-color", "rgb(18, 121, 230)");
  await expect(pandoraCard.getByText("Gemini is selected", { exact: true })).toHaveCount(0);
  await expect(gemini.getByText("Quota reached. Try again later.", { exact: true })).toHaveCount(0);
  await expect(list.getByText("Ready", { exact: true })).toBeVisible();
  await expect(gemini.getByRole("combobox", { name: "Gemini model" })).toHaveText("gemini-legacy-saved");
  expect(calls).not.toContain("listAiModels");
  await gemini.getByRole("combobox", { name: "Gemini model" }).click();
  await expect(page.getByText("Loading models…", { exact: true })).toBeVisible();
  await expect(page.getByRole("listbox").locator('[data-loader="breathe"]')).toBeVisible();
  releaseModels();
  const modelMenu = page.getByRole("listbox");
  const viewport = modelMenu.locator("[data-radix-select-viewport]");
  await expect(modelMenu.getByRole("option")).toHaveCount(42);
  await expect(modelMenu.getByRole("option", { name: "gemini-legacy-saved", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(gemini.getByText(/Your saved model is outside/)).toBeVisible();
  await expect(gemini.getByRole("combobox")).toHaveText("gemini-legacy-saved");
  await gemini.getByRole("combobox").click();
  expect(calls).not.toContain("setAiModel");
  await expect.poll(() => viewport.evaluate(element => element.scrollHeight - element.clientHeight)).toBeGreaterThan(200);
  await page.mouse.move(0, 0);
  await modelMenu.getByRole("option", { name: "gemini-sample-20", exact: true }).focus();
  for (const direction of ["up", "down"]) {
    const arrow = modelMenu.locator(`[data-slot="select-scroll-${direction}-button"]`);
    await expect(arrow).toBeVisible();
    const outer = (await modelMenu.boundingBox())!, box = (await arrow.boundingBox())!, icon = (await arrow.locator("svg").boundingBox())!;
    expect(box.x - outer.x).toBeGreaterThanOrEqual(8);
    expect(outer.x + outer.width - box.x - box.width).toBeGreaterThanOrEqual(8);
    expect(parseFloat(await arrow.evaluate(element => getComputedStyle(element).borderRadius))).toBeGreaterThan(0);
    expect(Math.abs(icon.x + icon.width / 2 - box.x - box.width / 2)).toBeLessThan(1);
    expect(Math.abs(icon.y + icon.height / 2 - box.y - box.height / 2)).toBeLessThan(1);
  }
  await modelMenu.screenshot({ path: `test-results/model-menu-insets-${width}.png` });
  await viewport.evaluate(element => { element.scrollTop = 0; });
  await page.getByRole("option", { name: "gemini-next", exact: true }).click();
  await expect(gemini.getByRole("combobox")).toHaveText("gemini-next");
  await gemini.getByRole("button", { name: "Test Gemini" }).click();
  await expect(gemini.getByRole("status", { name: "Gemini test result" })).toHaveText("Test failed. Check this connection's status.");
  await settings.screenshot({ path: `test-results/ai-test-inline-${width}.png` });
  await expect(settings.getByRole("status", { name: "AI connection update" })).toHaveCount(0);
  rejectTest = false;
  await gemini.getByRole("button", { name: "Test Gemini" }).click();
  await expect(gemini.getByRole("status", { name: "Gemini test result" })).toHaveText("Connection works.");
  await expect(gemini.getByText("Selected", { exact: true })).toBeVisible();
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
  const groqRadio = list.getByRole("radio", { name: "Groq", exact: true });
  await groqRadio.check();
  await expect(groqRadio).toBeChecked();
  await expect(list.getByRole("listitem", { name: "Groq connection" })).toHaveCSS("border-color", "rgb(18, 121, 230)");
  await expect(gemini).not.toHaveCSS("border-color", "rgb(18, 121, 230)");
  expect(calls).toContain("selectAi");
  await expect(list.getByRole("button", { name: /^Reorder / })).toHaveCount(0);
  rejectSelection = true;
  await list.getByRole("radio", { name: "Gemini", exact: true }).click();
  // D-428: a failed switch reports as a toast, so it's seen even after Apply closed Settings.
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Couldn't select this AI" })).toBeVisible();
  await expect(groqRadio).toBeChecked();
  rejectSelection = false;
  await settings.getByRole("radio", { name: "Pandora AI", exact: true }).check();
  await expect(settings.getByRole("radio", { name: "Pandora AI", exact: true })).toBeChecked();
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
  await expect(list.getByText("Ready", { exact: true })).toHaveCount(2);
});
