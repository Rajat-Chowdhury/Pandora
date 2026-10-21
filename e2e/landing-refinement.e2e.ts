import { expect, test } from "@playwright/test";

test("section compositions use the viewport and How keeps its panel edge visible", async ({ page }) => {
  await page.setViewportSize({ width: 1316, height: 1244 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Sections", exact: true }).getByRole("link", { name: "Stories", exact: true }).click();
  const stories = page.locator("#stories");
  await expect.poll(() => stories.evaluate(el => Math.abs(el.getBoundingClientRect().top - 64))).toBeLessThan(2);
  expect(await stories.evaluate(el => {
    const heading = el.querySelector('h2')!.getBoundingClientRect(), cards = el.querySelector('.landing-stories')!.getBoundingClientRect();
    const center = (heading.top + cards.bottom) / 2;
    return Math.abs(center - (64 + (innerHeight - 64) / 2));
  })).toBeLessThan(55);
  await stories.screenshot({ path: "test-results/stories-balanced.png" });
  await page.getByRole("navigation", { name: "Sections", exact: true }).getByRole("link", { name: "How it works", exact: true }).click();
  await expect.poll(() => page.locator("#how").evaluate(el => Math.abs(el.getBoundingClientRect().top - 116))).toBeLessThan(2);
});

test("all gradient words replay on hover, tap and keyboard and stay still with reduced motion", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const word of await page.locator(".landing-flow, .landing-sweep").all()) {
    await word.scrollIntoViewIfNeeded();
    await word.hover();
    const time = () => word.evaluate(el => el.getAnimations().find(a => a instanceof CSSAnimation && ["gradient-sweep", "gradient-replay"].includes(a.animationName))?.currentTime as number | undefined);
    const finish = () => word.evaluate(el => el.getAnimations().find(a => a instanceof CSSAnimation && ["gradient-sweep", "gradient-replay"].includes(a.animationName))!.finish());
    await finish();
    await page.mouse.move(0, 0);
    await word.hover();
    await expect.poll(time).toBeLessThan(2400);
    await finish();
    await word.dispatchEvent("pointerdown", { pointerType: "touch" });
    await expect.poll(time).toBeLessThan(2400);
    await finish();
    await word.focus();
    await page.keyboard.press("Enter");
    await expect.poll(time).toBeLessThan(2400);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const word of await page.locator(".landing-flow, .landing-sweep").all()) await expect(word).toHaveCSS("animation-name", "none");
});

test.describe("touch node previews", () => {
  test.use({ isMobile: true, hasTouch: true });
  for (const width of [390, 768]) test(`tap inspects first; only a fresh Open tap opens a tab at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await context.route("https://collectui.com/**", route => route.fulfill({ body: "Reference destination" }));
    await page.addInitScript(() => {
      const arc = CanvasRenderingContext2D.prototype.arc;
      CanvasRenderingContext2D.prototype.arc = function (...args: Parameters<typeof arc>) {
        if (args[2] === 3.2 && this.canvas.closest(".landing-demo-canvas")) {
          const p = new DOMPoint(args[0], args[1]).matrixTransform(this.getTransform());
          const points = JSON.parse(this.canvas.dataset.items ?? "[]");
          points.push({ x: p.x * this.canvas.clientWidth / this.canvas.width, y: p.y * this.canvas.clientHeight / this.canvas.height });
          this.canvas.dataset.items = JSON.stringify(points.slice(-100));
        }
        return Reflect.apply(arc, this, args);
      };
    });
    await page.goto("/");
    const surface = page.locator(".landing-demo-canvas"), canvas = surface.locator("canvas");
    await surface.scrollIntoViewIfNeeded();
    await expect(surface.getByRole("status")).toHaveCount(0);
    await expect(canvas).toHaveAttribute("data-items");
    await page.getByRole("button", { name: "Reset demo", exact: true }).tap();
    const point = await canvas.evaluate(el => {
      const frame = el.getBoundingClientRect();
      const points: { x: number; y: number }[] = JSON.parse(el.dataset.items ?? "[]");
      const p = points.reverse().find(p => p.x > 64 && p.x < frame.width - 64 && p.y > 110 && p.y < frame.height - 190)!;
      return { x: frame.left + p.x, y: frame.top + p.y };
    });
    await page.touchscreen.tap(point.x, point.y);
    const preview = page.locator(".landing-demo [data-node-preview]");
    await expect(preview).toBeVisible();
    expect(context.pages()).toHaveLength(1);
    const open = preview.getByRole("link", { name: "Open", exact: true });
    // WebKit can retarget the original gesture's compatibility click to the newly mounted card.
    const accidental = page.waitForEvent("popup", { timeout: 300 }).catch(() => null);
    await open.dispatchEvent("click", { detail: 1 });
    expect(await accidental).toBeNull();
    const destination = await open.getAttribute("href");
    const popup = page.waitForEvent("popup");
    await open.tap();
    const tab = await popup;
    await expect(tab).toHaveURL(destination!);
    await tab.close();
  });
});
