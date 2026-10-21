import { expect, test } from "@playwright/test";

for (const width of [390, 1478]) test(`product art uses inert workspace components at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1100 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const cards = page.locator(".landing-cards");
  await cards.scrollIntoViewIfNeeded();
  await expect(cards.locator(".landing-product-preview > [inert]")).toHaveCount(2);
  await expect(cards.locator("img[src^='/product/']")).toHaveCount(0);
  await expect(cards.locator("textarea")).toHaveAttribute("readonly", "");
  await expect(cards.locator(".landing-product-tags img[src='/landing-thumbnails/14.jpg']")).toBeVisible();
  await expect(cards.locator(".landing-product-tags img[src='/landing-thumbnails/14.jpg']")).toHaveCSS("opacity", "1");
  await cards.locator(".landing-product-graph").scrollIntoViewIfNeeded();
  await expect(cards.locator("canvas")).toBeVisible();
  await cards.screenshot({ path: `test-results/product-components-${width}.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const save = page.locator("#how-save");
  await save.scrollIntoViewIfNeeded();
  await expect(save.locator(".landing-flow-mesh canvas")).toBeVisible();
  await expect(save.locator(".landing-flow-mesh [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "false");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await save.scrollIntoViewIfNeeded();
  await expect(save.locator(".landing-flow-mesh [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "true");
});
