import { expect, test } from "@playwright/test";

test("landing feature, How it works, AI-use and story cards stay quiet on hover (D-420)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const selector of [".landing-card", "#how", ".landing-stories article", ".ai-usage-card"]) {
    const card = page.locator(selector).first();
    await card.scrollIntoViewIfNeeded();
    await card.hover({ position: { x: 32, y: 32 } });
    await expect(card).not.toHaveClass(/card-glow/);
  }
});

test("dynamic graph preview stays neutral and keeps its controls usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await page.locator(".landing-demo-hint button").first().click();
  const card = page.locator("[data-node-preview]");
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS("position", "absolute");
  await card.hover();
  await expect(card).not.toHaveClass(/card-glow/);
  const link = card.getByRole("link", { name: "Open", exact: true });
  await page.keyboard.press("Tab");
  await link.focus();
  await expect(link).toBeFocused();
  expect(await card.evaluate(el => getComputedStyle(el, "::after").content)).toBe("none");
});
