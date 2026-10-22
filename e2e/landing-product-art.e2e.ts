import { expect, test } from "@playwright/test";

for (const width of [390, 1316]) test(`product art zooms the tags over shared mesh and blends the graph at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1244 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const cards = page.locator(".landing-cards");
  await cards.scrollIntoViewIfNeeded();
  if (width > 1000) expect(await cards.evaluate(el => el.closest("section")!.getBoundingClientRect().height)).toBeGreaterThanOrEqual(1178);
  await expect(cards.locator(".landing-product-preview > [inert]")).toHaveCount(3);
  for (const preview of await page.locator(".landing-product-tags .reference-card").all()) {
    await expect(preview.locator("[data-card-heading] [data-favorite-toggle]")).toHaveCount(1);
    await expect(preview.locator('[data-card-actions] button[aria-label^="Options for"]')).toHaveCount(1);
  }
  expect(await cards.locator(".landing-product-tags .reference-card").evaluate(el => {
    const card = el.getBoundingClientRect(), frame = el.closest(".landing-card-art")!.getBoundingClientRect();
    return Math.abs(card.x + card.width / 2 - frame.x - frame.width / 2);
  })).toBeLessThan(2);
  expect((await cards.locator(".landing-product-tags .reference-card").boundingBox())!.width).toBeGreaterThanOrEqual(287);
  await expect(cards.locator(".landing-card-art-tags .landing-tile-mesh canvas")).toBeVisible();
  await expect(cards.locator("img[src^='/product/']")).toHaveCount(0);
  await expect(cards.locator("textarea")).toHaveAttribute("readonly", "");
  await expect(cards.locator(".landing-product-tags img[src='/landing-thumbnails/14.jpg']")).toBeVisible();
  await expect(cards.locator(".landing-product-tags img[src='/landing-thumbnails/14.jpg']")).toHaveCSS("opacity", "1");
  await cards.locator(".landing-product-graph").scrollIntoViewIfNeeded();
  await expect(cards.locator(".landing-product-graph canvas")).toBeVisible();
  await expect(cards.locator(".landing-card-art-graph")).toHaveCSS("mask-image", /linear-gradient/);
  expect(await cards.locator(".landing-card-art-graph").evaluate(el => getComputedStyle(el, "::before").display)).toBe("none");
  await expect(cards.getByRole("group", { name: "Graph preview zoom controls" })).toHaveCount(0);
  await cards.screenshot({ path: `test-results/product-components-${width}.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const save = page.locator("#how-save");
  await save.scrollIntoViewIfNeeded();
  await expect(save.locator(".landing-flow-composer")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(save.locator(".landing-flow-mesh canvas")).toBeVisible();
  await expect(save.locator(".landing-flow-mesh [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "false");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await save.scrollIntoViewIfNeeded();
  await expect(save.locator(".landing-flow-mesh [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "true");
  const find = page.locator("#how-find");
  await find.scrollIntoViewIfNeeded();
  await expect(find.locator(".landing-flow-composer")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const favourite = page.locator("#how-favourite");
  await favourite.scrollIntoViewIfNeeded();
  await expect(favourite.locator(".landing-flow-mesh canvas")).toBeVisible();
});
