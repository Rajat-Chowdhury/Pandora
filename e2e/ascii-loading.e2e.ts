import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) test(`content-coloured ASCII precedes the original image at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  const requests: string[] = [];
  page.on("request", request => requests.push(request.url()));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/storage/v1/object/public/thumbs/**", async route => {
    if (!route.request().url().includes("1450f0-ffffff")) return route.abort();
    await gate;
    await route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="blue"/></svg>' });
  });
  await page.goto("/tokens/ascii", { waitUntil: "domcontentloaded" });
  const cards = page.locator(".reference-card");
  await expect(cards).toHaveCount(3);
  const blue = cards.nth(0).locator("[data-ascii-thumbnail]");
  const purple = cards.nth(1).locator("[data-ascii-thumbnail]");
  await expect(blue).toHaveCSS("background-color", "rgb(20, 80, 240)");
  await expect(blue).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(purple).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(purple).toHaveCSS("color", "rgb(112, 72, 160)");
  await expect(blue.locator("pre")).not.toBeEmpty();
  const image = cards.nth(0).locator("img");
  expect(await image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(0);
  await page.screenshot({ path: test.info().outputPath(`ascii-before-${width}.png`), fullPage: true });
  release();
  await expect(blue).toHaveCount(0);
  await expect(image).toHaveCSS("opacity", "1");
  await expect(cards.nth(2).locator("[data-ascii-thumbnail] pre")).not.toBeEmpty();
  expect(requests.filter(url => url.includes("thumbnail-ascii"))).toEqual([]);
  await page.screenshot({ path: test.info().outputPath(`ascii-after-${width}.png`), fullPage: true });
});
