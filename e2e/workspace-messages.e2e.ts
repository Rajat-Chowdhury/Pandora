import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { DAY, type MessageState } from "../lib/workspace-messages";

async function server(context: BrowserContext, patch: Partial<MessageState> = {}) {
  let state: MessageState = { visits: 3, created_at: new Date(Date.now() - 8 * DAY).toISOString(), visit_started_at: new Date().toISOString(), last_prompt_at: null, last_prompt_kind: null, share_next_at: null, share_done_at: null, claimed: false, ...patch };
  const calls: string[] = [];
  await context.route("**/api/workspace-sync", route => route.fulfill({ json: { version: "1" } }));
  await context.route("**/api/workspace-operation*", route => route.fulfill({ json: { operations: [] } }));
  await context.route("**/tokens/workspace*", async route => {
    const id = route.request().headers()["next-action"];
    if (!id) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[id]?.exportedName;
    let result: unknown = name === "getAiStatus" ? { connected: true, status: "ok" } : {};
    if (name === "workspaceMessage") {
      const [event, kind] = route.request().postDataJSON(); calls.push(event);
      if (event === "show") state = { ...state, claimed: !state.last_prompt_at, last_prompt_at: new Date().toISOString(), last_prompt_kind: kind };
      if (event === "shared") state = { ...state, share_done_at: new Date().toISOString() };
      if (event === "dismiss") state = { ...state, share_next_at: new Date(Date.now() + 60 * DAY).toISOString() };
      result = state;
    }
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  return calls;
}
async function ready(page: Page, calls: string[]) {
  await page.clock.install();
  await page.goto("/tokens/workspace?messages=1");
  await expect.poll(() => calls.includes("visit")).toBe(true);
  await expect(page.locator(".workspace")).toHaveAttribute("data-loading", "false");
  await page.clock.runFor(1500);
  await page.evaluate(() => { const announcement = document.createElement("p"); announcement.className = "sr-only"; announcement.setAttribute("role", "alert"); announcement.textContent = "Workspace ready"; document.body.append(announcement); });
  await page.mouse.move(10, 100);
}

for (const width of [390, 1280]) test(`install waits for idle, respects interruptions and dismisses for 30 days at ${width}px`, async ({ page, context }) => {
  const calls = await server(context);
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page, calls);
  const card = page.locator("[data-workspace-message]");
  await page.clock.fastForward(10_000);
  await expect(card).toHaveCount(0);
  await page.mouse.move(15, 105);
  await page.clock.fastForward(14_000);
  await expect(card).toHaveCount(0);
  await page.clock.fastForward(1000);
  await expect(card).toContainText("Keep Pandora close.");
  await page.clock.fastForward(120_000);
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS("backdrop-filter", "blur(20px) saturate(1.1)");
  const box = (await card.boundingBox())!, dock = (await page.locator(".workspace-dock-shell").boundingBox())!;
  expect(dock.y - box.y - box.height).toBeCloseTo(12, 0);
  expect(box.x).toBeGreaterThanOrEqual(16);
  expect(box.x + box.width).toBeLessThanOrEqual(width - 16);
  await page.screenshot({ path: `test-results/workspace-install-${width}.png` });
  await card.getByRole("button", { name: "Not now", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add new", exact: true })).toBeFocused();
  const device = await page.evaluate(() => JSON.parse(localStorage.getItem("pandora:install-message:v1")!));
  expect(device.nextAt).toBeGreaterThan(Date.now() + 29 * DAY);
  await page.clock.fastForward(60_000);
  await expect(card).toHaveCount(0);
  expect(calls.filter(event => event === "show")).toHaveLength(1);
});

test("share uses the public origin, records opening once and does not return on reload", async ({ page, context }) => {
  const calls = await server(context);
  await context.addInitScript(() => {
    localStorage.setItem("pandora:install-message:v1", JSON.stringify({ installed: true, nextAt: 0 }));
    Object.defineProperty(navigator, "share", { value: async (data: unknown) => { (window as Window & { shared?: unknown }).shared = data; } });
  });
  await ready(page, calls);
  await page.clock.fastForward(15_000);
  const card = page.locator("[data-workspace-message]");
  await expect(card).toContainText("Enjoying Pandora?");
  await page.screenshot({ path: "test-results/workspace-share.png" });
  await card.getByRole("button", { name: "Share Pandora", exact: true }).click();
  await expect.poll(() => calls.includes("shared")).toBe(true);
  expect(await page.evaluate(() => (window as Window & { shared?: { url: string } }).shared?.url)).toBe("http://localhost:3100");
  await page.reload();
  await page.clock.fastForward(30_000);
  await expect(card).toHaveCount(0);
});

test("editing, menus, error/toast feedback and offline state suppress the card and restart its idle delay", async ({ page, context }) => {
  const calls = await server(context);
  await ready(page, calls);
  const card = page.locator("[data-workspace-message]");
  await page.getByRole("searchbox", { name: "Search inspirations", exact: true }).focus();
  await page.clock.fastForward(30_000); await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.clock.fastForward(30_000); await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.evaluate(() => { const notice = document.createElement("div"); notice.id = "test-feedback"; notice.setAttribute("role", "alert"); notice.setAttribute("data-sonner-toast", ""); notice.textContent = "Operation failed"; document.body.append(notice); });
  await page.mouse.move(10, 100);
  await page.clock.fastForward(30_000); await expect(card).toHaveCount(0);
  await page.evaluate(() => document.getElementById("test-feedback")?.remove());
  await context.setOffline(true);
  await page.clock.fastForward(30_000); await expect(card).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByText("Offline. Edits stay on this device.", { exact: true })).toHaveCount(0);
  await page.clock.runFor(1000);
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
  await page.mouse.click(10, 100);
  await page.clock.fastForward(14_000); await expect(card).toHaveCount(0);
  await page.clock.fastForward(1000); await expect(card).toBeVisible();
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await expect(card).toHaveCount(0);
});

test("app installation permanently suppresses its card in this browser", async ({ page, context }) => {
  const calls = await server(context, { visits: 2 });
  await ready(page, calls);
  await page.clock.fastForward(15_000);
  await expect(page.locator("[data-workspace-message]")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.locator("[data-workspace-message]")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("pandora:install-message:v1")!).installed)).toBe(true);
});

test("a background tab waits for a fresh idle period after returning", async ({ page, context }) => {
  const calls = await server(context);
  await ready(page, calls);
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, value: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.clock.fastForward(30_000);
  await expect(page.locator("[data-workspace-message]")).toHaveCount(0);
  await page.evaluate(() => { delete (document as unknown as { hidden?: boolean }).hidden; document.dispatchEvent(new Event("visibilitychange")); });
  await page.mouse.click(10, 100);
  await page.clock.fastForward(15_000);
  await expect(page.locator("[data-workspace-message]")).toBeVisible();
});

test("unavailable preferences fail quietly without a promotional card", async ({ page, context }) => {
  const calls = await server(context);
  await context.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error("Storage blocked"); }; });
  await page.clock.install(); await page.goto("/tokens/workspace?messages=1");
  await page.clock.fastForward(30_000);
  await expect(page.locator("[data-workspace-message]")).toHaveCount(0);
  expect(calls.includes("visit")).toBe(false);
});

test("native installation runs from the click and remembers acceptance", async ({ page, context }) => {
  const calls = await server(context);
  await ready(page, calls);
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, { prompt: async () => { document.body.dataset.installRequested = "true"; }, userChoice: Promise.resolve({ outcome: "accepted" }) });
    window.dispatchEvent(event);
  });
  await page.clock.fastForward(15_000);
  await page.getByRole("button", { name: "Install Pandora", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-install-requested", "true");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("pandora:install-message:v1")!).installed)).toBe(true);
});

test.describe("iPhone installation", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", viewport: { width: 390, height: 900 } });
  test("uses Safari instructions without promising direct share-target support", async ({ page, context }) => {
    const calls = await server(context);
    await ready(page, calls);
    await page.clock.fastForward(15_000);
    const card = page.locator("[data-workspace-message]");
    await expect(card).not.toContainText("share links");
    await card.getByRole("button", { name: "How to install", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Install Pandora", exact: true });
    await expect(dialog).toContainText("Safari");
    await expect(dialog).toContainText("Add to Home Screen");
    await dialog.getByRole("button", { name: "Got it", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Add new", exact: true })).toBeFocused();
  });
});
