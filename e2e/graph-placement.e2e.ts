import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) test(`preview avoids dock, notices and screen edges at ${width}px`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
  const demo = page.locator(".landing-demo");
  await demo.scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await page.locator(".landing-demo-hint button").first().click();
  const preview = demo.locator("[data-node-preview]");
  await expect(preview).toBeVisible();
  const clear = () => preview.evaluate(card => {
    const r = card.getBoundingClientRect();
    const frame = card.closest(".landing-demo")!.getBoundingClientRect();
    const overlaps = Array.from(document.querySelectorAll(".landing-demo-dock, .landing-demo-tools, .landing-header, [data-sonner-toast]")).some(el => {
      const o = el.getBoundingClientRect();
      return r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top;
    });
    return !overlaps && r.left >= Math.max(0, frame.left) && r.right <= Math.min(innerWidth, frame.right) && r.top >= Math.max(0, frame.top) && r.bottom <= Math.min(innerHeight, frame.bottom);
  });
  await expect.poll(clear).toBe(true);
  await page.evaluate(() => {
    const toast = document.createElement("div");
    toast.dataset.sonnerToast = "true";
    toast.textContent = "Sample notification";
    toast.style.cssText = "position:fixed;right:16px;bottom:210px;width:230px;height:90px;z-index:50";
    document.body.append(toast);
  });
  await expect.poll(clear).toBe(true);
  await page.setViewportSize({ width, height: 740 });
  await expect.poll(clear).toBe(true);
});

test("empty space between top tabs and profile reaches the graph canvas", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/tokens#workspace");
  const popular = page.getByRole("radio", { name: "Popular", exact: true });
  await expect(async () => { await popular.click(); await expect(popular).toBeChecked({ timeout: 1000 }); }).toPass();
  await page.locator(".workspace").scrollIntoViewIfNeeded();
  await expect(page.getByRole("region", { name: "Popular graph", exact: true }).locator("canvas")).toBeVisible();
  expect(await page.locator(".workspace header").evaluate(header => {
    const r = header.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.tagName;
  })).toBe("CANVAS");
  await expect(popular).toBeEnabled();
  await expect(page.getByRole("button", { name: /profile|account/i }).first()).toBeEnabled();
});

test("rapid node hovering does not inherit a previous card's scrollbar", async ({ page }) => {
  await page.addInitScript(() => {
    const arc = CanvasRenderingContext2D.prototype.arc;
    CanvasRenderingContext2D.prototype.arc = function (...args: Parameters<typeof arc>) {
      if (args[2] === 3.2 && this.canvas.closest(".landing-demo-canvas")) {
        const p = new DOMPoint(args[0], args[1]).matrixTransform(this.getTransform());
        const points = JSON.parse(this.canvas.dataset.itemPoints ?? "[]");
        points.push({ x: p.x * this.canvas.clientWidth / this.canvas.width, y: p.y * this.canvas.clientHeight / this.canvas.height });
        this.canvas.dataset.itemPoints = JSON.stringify(points.slice(-50));
      }
      return Reflect.apply(arc, this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto("/");
  const surface = page.locator(".landing-demo-canvas");
  await surface.scrollIntoViewIfNeeded();
  const canvas = surface.locator("canvas");
  await expect(canvas).toHaveAttribute("data-item-points");
  await page.getByRole("button", { name: "Reset demo", exact: true }).click(); // Keep captured node coordinates aligned with the settled camera.
  const frame = (await canvas.boundingBox())!;
  const points: { x: number; y: number }[] = JSON.parse((await canvas.getAttribute("data-item-points"))!);
  const titles = new Set<string>();
  const preview = surface.locator("[data-node-preview]");
  for (const point of points.filter(p => p.x > 50 && p.x < frame.width - 50 && p.y > 100 && p.y < frame.height - 200)) {
    await page.mouse.move(frame.x + point.x, frame.y + point.y);
    try { await preview.waitFor({ state: "visible", timeout: 120 }); } catch { continue; }
    titles.add((await preview.getAttribute("aria-label"))!);
    await expect.poll(() => preview.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    if (titles.size >= 4) break;
  }
  expect(titles.size).toBeGreaterThanOrEqual(3);
});
