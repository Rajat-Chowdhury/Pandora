import { expect, test } from "@playwright/test";

test("embedded node tree lets wheel scrolling pass through without zooming", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const graph = page.locator("#how-tag");
  await graph.scrollIntoViewIfNeeded();
  await expect(graph.getByRole("status")).toHaveCount(0);
  const canvas = graph.locator("canvas").first();
  await expect(canvas).toHaveCSS("touch-action", "pan-y pinch-zoom");
  const zoom = () => canvas.evaluate(el => (el as HTMLCanvasElement & { __zoom: { k: number } }).__zoom.k);
  const beforeZoom = await zoom(), beforeScroll = await page.evaluate(() => scrollY);
  const frame = (await canvas.boundingBox())!;
  await page.mouse.move(frame.x + 20, frame.y + frame.height / 2);
  await page.mouse.wheel(0, 180);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(beforeScroll + 100);
  expect(await zoom()).toBeCloseTo(beforeZoom, 5);
  const features = page.locator(".landing-bento-hero");
  await features.scrollIntoViewIfNeeded();
  await expect(features.locator("canvas")).toBeVisible();
  await expect(features.locator("img")).toHaveCount(0);
  await expect(features.locator("figcaption")).toHaveText("Explore your references through their connections");
  await expect(page.locator(".landing-tile-ai")).toContainText("AI enabled");
  await features.screenshot({ path: "test-results/features-live-graph.png" });
});

test.describe("phone reading flow", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test("steps and stories stay readable, and swiping the graph scrolls the page", async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".landing-step-list")).toBeHidden();
    await expect(page.locator(".landing-mobile-step-copy:visible")).toHaveCount(5);
    const graph = page.locator("#how-tag");
    await graph.scrollIntoViewIfNeeded();
    await expect(graph.locator("canvas").first()).toBeVisible();
    const frame = (await graph.boundingBox())!, before = await page.evaluate(() => scrollY);
    const client = await context.newCDPSession(page);
    const x = frame.x + 20, y = Math.min(frame.y + frame.height / 2, 650);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let distance = 20; distance <= 180; distance += 20) {
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - distance }] });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 80);
    await page.locator("#how-save").scrollIntoViewIfNeeded();
    await page.screenshot({ path: "test-results/mobile-walkthrough.png" });
    const stories = page.locator(".landing-stories");
    await stories.scrollIntoViewIfNeeded();
    const boxes = await stories.locator("li").evaluateAll(cards => cards.map(card => {
      const r = card.getBoundingClientRect(); return { x: r.x, right: r.right, top: r.top, bottom: r.bottom };
    }));
    for (const [index, box] of boxes.entries()) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(390);
      if (index) expect(box.top).toBeGreaterThan(boxes[index - 1].bottom);
    }
    for (const stats of await stories.locator("dl").all()) {
      expect(await stats.locator("dd").evaluateAll(values => {
        const tops = values.map(value => value.getBoundingClientRect().top);
        return Math.max(...tops) - Math.min(...tops);
      })).toBeLessThan(1);
    }
    await page.locator("#stories-title").scrollIntoViewIfNeeded();
    await page.screenshot({ path: "test-results/mobile-stories.png" });
  });
});

test("footer preloads and keeps its logo and actions static while its title sweeps", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const footer = page.locator(".landing-footer-inner"), title = footer.locator("h2"), actions = footer.locator(".landing-footer-actions");
  await expect(page.locator(".landing-bubble")).toHaveAttribute("data-bubble-ready", "true", { timeout: 30000 });
  await expect(page.locator(".landing-bubble")).toHaveAttribute("data-bubble-moving", "false");
  await expect(title).toHaveCSS("opacity", "1");
  await expect(actions).toHaveCSS("opacity", "1");
  await footer.scrollIntoViewIfNeeded();
  await expect(footer.locator(".landing-footer-mark")).toHaveCSS("animation-name", "none");
  await expect(title).toHaveAttribute("data-sweep", "", { timeout: 3000 });
  await expect(actions).toHaveCSS("opacity", "1", { timeout: 5000 });
  await expect(footer.locator(".breathe")).toHaveCount(0);
  await expect(footer.getByRole("button", { name: "Send feedback" })).toHaveCount(0);
  await title.hover();
  await expect(title).toHaveCSS("animation-name", "gradient-replay");
  expect(await title.evaluate(el => getComputedStyle(el).backgroundImage.includes("rgba(0, 0, 0, 0)"))).toBe(false);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(title).toHaveCSS("opacity", "1");
  await expect(actions).toHaveCSS("opacity", "1");
});

test("visible headings replay every five seconds, while offscreen headings stay finished", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const word = page.locator("#features-title .landing-sweep");
  await word.scrollIntoViewIfNeeded();
  await expect(word).toHaveCSS("animation-name", "gradient-replay", { timeout: 7000 });
  const start = () => word.evaluate(el => el.getAnimations().find(a => a instanceof CSSAnimation && a.animationName === "gradient-replay")?.startTime);
  await page.locator("h1").scrollIntoViewIfNeeded();
  const before = await start();
  await page.waitForTimeout(5500);
  expect(await start()).toBe(before);
  await expect(page.locator(".landing-device-camera")).toHaveCount(0);
  await expect(page.locator(".landing-demo-wrap")).toHaveCSS("overflow", "hidden");
});

test("auth errors use the shared glass surface", async ({ page }) => {
  await page.goto("/login?error=expired");
  const alert = page.locator(".auth-page").getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toHaveCSS("backdrop-filter", /blur\(20px\)/);
  await expect(alert).toHaveCSS("border-radius", "12px");
  await alert.screenshot({ path: "test-results/auth-glass-error.png" });
});
