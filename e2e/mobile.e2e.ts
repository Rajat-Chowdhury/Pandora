import { expect, test, type Locator } from "@playwright/test";

test.use({ isMobile: true, hasTouch: true });

async function fitsViewport(surface: Locator) {
  expect(await surface.evaluate(el => {
    const box = el.getBoundingClientRect();
    return box.left >= -1 && box.right <= innerWidth + 1 && box.top >= -1 && box.bottom <= innerHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
  })).toBe(true);
}

for (const [width, height] of [[320, 568], [390, 844], [568, 320], [768, 1024]]) {
  test(`touch navigation, auth and public pages at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Mobile sections" });
    await expect(async () => {
      if (!await menu.isVisible()) await page.getByRole("button", { name: "Open navigation" }).tap();
      await expect(menu).toBeVisible({ timeout: 1000 });
    }).toPass();
    await menu.getByRole("link", { name: "Features", exact: true }).tap();
    await expect.poll(() => page.locator("#features").evaluate(el => Math.abs(el.getBoundingClientRect().top - 64))).toBeLessThan(2);
    await expect(menu).toBeHidden();
    const navigation = page.getByRole("button", { name: "Open navigation" });
    await navigation.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(menu.getByRole("link", { name: "How it works", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(navigation).toBeFocused();
    const favourite = page.locator("#how-favourite");
    await favourite.scrollIntoViewIfNeeded();
    const heart = favourite.getByRole("button", { name: /favourites/ });
    await expect(heart).toBeVisible();
    expect((await heart.boundingBox())!.height).toBeGreaterThanOrEqual(32);
    await expect(heart).toHaveCSS("border-radius", "8px");
    const pressed = await heart.getAttribute("aria-pressed");
    await heart.tap();
    await expect(heart).toHaveAttribute("aria-pressed", pressed === "true" ? "false" : "true");
    await expect(heart).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(favourite.locator(".reference-card a")).toHaveCSS("border-radius", "8px");
    await expect(page.locator(".landing-footer nav a")).toHaveText(["Privacy policy", "Terms", "Sitemap"]);
    for (const path of ["/login", "/signup", "/reset", "/tokens/welcome", "/privacy", "/tokens/error"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const sizes = await page.locator('input:not([type="hidden"]), textarea').evaluateAll(fields => fields.filter(field => field.getClientRects().length && getComputedStyle(field).visibility !== "hidden").map(field => parseFloat(getComputedStyle(field).fontSize)));
      for (const size of sizes) expect(size).toBeGreaterThanOrEqual(16);
    }
    const sitemap = await page.request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).toContain("/privacy</loc>");
    expect(await sitemap.text()).not.toContain("/app</loc>");
  });

  test(`touch workspace and scrollable panels at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/tokens#workspace");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const profile = page.getByRole("button", { name: "Open profile menu" });
    const menu = page.getByRole("menu");
    await expect(async () => {
      if (!await menu.isVisible()) await profile.tap();
      await expect(menu).toBeVisible({ timeout: 1000 });
    }).toPass();
    await fitsViewport(menu);
    await menu.getByRole("menuitem", { name: "Settings", exact: true }).tap();
    const settings = page.getByRole("dialog", { name: "Settings", exact: true });
    await expect(settings).toBeVisible();
    await fitsViewport(settings);
    await settings.getByRole("button", { name: "Close", exact: true }).tap();
    await expect(settings).toBeHidden();
    const workspace = page.getByRole("region", { name: "Workspace preview" });
    await workspace.getByRole("radio", { name: "Popular", exact: true }).tap();
    const search = workspace.getByRole("searchbox", { name: "Search inspirations", exact: true });
    await expect(search).toBeVisible();
    await workspace.getByRole("button", { name: "Filters", exact: true }).tap();
    const filters = page.getByRole("dialog", { name: "Filters", exact: true });
    await expect(filters).toBeVisible();
    await fitsViewport(filters);
    await filters.getByRole("button", { name: "Advanced", exact: true }).tap();
    await fitsViewport(filters);
    await filters.getByRole("button", { name: "Close", exact: true }).tap();
    await search.tap();
    await expect(search).toBeFocused();
    const add = workspace.getByRole("button", { name: "Add new", exact: true });
    expect((await add.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `test-results/mobile-workspace-${width}.png` });
  });
}
