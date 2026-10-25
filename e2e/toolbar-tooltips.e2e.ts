import { expect, test, type Locator, type Page } from "@playwright/test";

async function delayedHint(page: Page, button: Locator, text: string) {
  await page.mouse.move(0, 0, { steps: 5 });
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await button.hover();
  await expect(button).not.toHaveAttribute("title");
  await page.waitForTimeout(500);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(page.getByRole("tooltip")).toHaveText(text, { timeout: 1500 });
}

for (const width of [390, 1280]) test(`AI copy and delayed Tag/Stop hints at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens/glow");
  await delayedHint(page, page.getByRole("button", { name: "AI available", exact: true }), "AI is online");
  await page.screenshot({ path: `test-results/ai-online-tooltip-${width}.png` });
  await delayedHint(page, page.getByRole("button", { name: "Stop Add", exact: true }), "Stop adding");
  await page.getByRole("button", { name: "Finish preview", exact: true }).click();
  await delayedHint(page, page.getByRole("button", { name: "Add a tag", exact: true }), "Add tags");
  await page.getByRole("button", { name: "Search running", exact: true }).click();
  await delayedHint(page, page.getByRole("button", { name: "Stop search", exact: true }), "Stop search");
  await page.screenshot({ path: `test-results/toolbar-tooltip-${width}.png` });
});

for (const width of [390, 1280]) test(`delayed Filter/Fit/Close/Go back hints at ${width}px`, async ({ page, context }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await context.route("**/api/workspace-sync", route => route.fulfill({ json: { version: "1" } }));
  await context.route("**/api/workspace-operation*", route => route.fulfill({ json: { operations: [] } }));
  await context.route("**/tokens/workspace*", route => route.request().headers()["next-action"] ? route.fulfill({ contentType: "text/x-component", body: '0:{"a":"$@1","f":"","b":"development"}\n1:{}\n' }) : route.continue());
  await page.goto("/tokens/workspace");
  await delayedHint(page, page.getByRole("button", { name: "Filters", exact: true }), "Filters");
  await delayedHint(page, page.getByRole("button", { name: "Reset view", exact: true }), "Fit view");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await delayedHint(page, page.getByRole("button", { name: "Close", exact: true }), "Close");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await delayedHint(page, page.getByRole("button", { name: "Close", exact: true }), "Close");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search inspirations", exact: true });
  await search.fill("reference");
  await search.press("Enter");
  await page.getByRole("button", { name: "Next search result", exact: true }).click();
  await delayedHint(page, page.getByRole("button", { name: "Previous search result", exact: true }), "Go back");
  await page.getByRole("button", { name: "Open profile menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  await delayedHint(page, page.getByRole("button", { name: "Close", exact: true }), "Close");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toHaveCount(0);
});
