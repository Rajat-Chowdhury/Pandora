import { expect, test, type Locator } from "@playwright/test";

test.use({ hasTouch: true, isMobile: true });
for (const width of [390, 768]) test(`swiping the hero graph and preview scrolls the page at ${width}px`, async ({ page, context }) => {
  await page.setViewportSize({ width, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const surface = page.locator(".landing-demo-canvas");
  await surface.scrollIntoViewIfNeeded();
  await expect(surface.locator("canvas")).toBeVisible();
  await expect(surface.getByRole("status")).toHaveCount(0);
  await expect(surface.locator("canvas")).toHaveCSS("touch-action", "pan-y pinch-zoom");
  const client = await context.newCDPSession(page);
  const swipe = async (x: number, y: number, card?: Locator) => {
    const offset = async () => await page.evaluate(() => scrollY) + (card ? await card.locator('[data-popup-body]').evaluate(el => el.scrollTop) : 0);
    const before = await offset();
    const gesture = async () => {
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let distance = 20; distance <= 180; distance += 20) await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - distance }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    await gesture();
    if (card) {
      // Compact cards can have less than 80px of content to scroll. Check body scrolling and page chaining separately.
      await expect.poll(offset).toBeGreaterThan(before);
      await card.locator('[data-popup-body]').evaluate(el => el.scrollTo(0, el.scrollHeight));
      const pageBefore = await page.evaluate(() => scrollY);
      await gesture();
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(pageBefore + 80);
    } else await expect.poll(offset).toBeGreaterThan(before + 80);
    let previous = -1;
    await expect.poll(async () => {
      const current = await offset();
      const stopped = Math.abs(current - previous) < 1;
      previous = current;
      return stopped;
    }, { intervals: [100] }).toBe(true);
  };
  const frame = (await surface.boundingBox())!;
  await swipe(frame.x + frame.width / 2, Math.min(frame.y + frame.height / 2, 650));
  await page.reload();
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await expect(page.locator(".landing-demo-hint")).toContainText("matches");
  await page.locator(".landing-demo-hint button").first().click();
  const preview = page.locator(".landing-demo [data-node-preview]");
  await expect(preview).toBeVisible();
  await preview.scrollIntoViewIfNeeded();
  await expect(preview).toHaveCSS("overscroll-behavior", "auto");
  const card = (await preview.boundingBox())!;
  await swipe(card.x + card.width / 2, Math.min(card.y + card.height / 2, 650), preview);
});
