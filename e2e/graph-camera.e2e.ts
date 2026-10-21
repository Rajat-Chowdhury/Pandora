import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) test(`graph stays over content and respects gesture mode at ${width}px`, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    const clear = CanvasRenderingContext2D.prototype.clearRect, arc = CanvasRenderingContext2D.prototype.arc, roundRect = CanvasRenderingContext2D.prototype.roundRect, fillText = CanvasRenderingContext2D.prototype.fillText;
    const record = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
      if (!ctx.canvas.closest(".landing-demo-canvas")) return;
      const p = new DOMPoint(x, y).matrixTransform(ctx.getTransform());
      const points = JSON.parse(ctx.canvas.dataset.points ?? "[]");
      points.push({ x: p.x * ctx.canvas.clientWidth / ctx.canvas.width, y: p.y * ctx.canvas.clientHeight / ctx.canvas.height });
      ctx.canvas.dataset.points = JSON.stringify(points.slice(-200));
    };
    CanvasRenderingContext2D.prototype.clearRect = function (...args: Parameters<typeof clear>) {
      if (this.canvas.closest(".landing-demo-canvas")) this.canvas.dataset.points = "[]";
      return Reflect.apply(clear, this, args);
    };
    CanvasRenderingContext2D.prototype.arc = function (...args: Parameters<typeof arc>) {
      record(this, args[0], args[1]);
      return Reflect.apply(arc, this, args);
    };
    CanvasRenderingContext2D.prototype.roundRect = function (...args: Parameters<typeof roundRect>) {
      record(this, args[0] + args[2] / 2, args[1] + args[3] / 2);
      return Reflect.apply(roundRect, this, args);
    };
    CanvasRenderingContext2D.prototype.fillText = function (...args: Parameters<typeof fillText>) {
      if (args[0] === "pricing" && this.canvas.closest(".landing-demo-canvas")) this.canvas.dataset.pricingPoint = JSON.stringify(JSON.parse(this.canvas.dataset.points ?? "[]").at(-1));
      return Reflect.apply(fillText, this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto("/");
  const surface = page.locator(".landing-demo-canvas"), canvas = surface.locator("canvas");
  await surface.scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute("data-points");
  const visiblePoints = () => canvas.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return (JSON.parse(el.dataset.points ?? "[]") as { x: number; y: number }[]).filter(p => p.x > 0 && p.x < rect.width && p.y > 0 && p.y < rect.height).length;
  });
  await expect.poll(visiblePoints).toBeGreaterThan(0);
  const frame = (await canvas.boundingBox())!;
  const camera = () => surface.evaluate(el => Array.from(el.querySelectorAll("*")).map(node => (node as HTMLElement & { __zoom?: { k: number; x: number; y: number } }).__zoom).find(Boolean)!);
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  const initial = await camera();
  for (const direction of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      await page.mouse.move(frame.x + (direction > 0 ? 10 : frame.width - 10), frame.y + 12);
      await page.mouse.down();
      await page.mouse.move(frame.x + (direction > 0 ? frame.width - 10 : 10), frame.y + frame.height / 2, { steps: 12 });
      await page.mouse.up();
    }
    const after = await camera();
    expect(Math.abs(after.x - initial.x)).toBeLessThan(3);
    expect(Math.abs(after.y - initial.y)).toBeLessThan(3);
    await expect.poll(visiblePoints).toBeGreaterThan(0);
  }
  await page.mouse.move(frame.x + 15, frame.y + 15);
  for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -400); await page.waitForTimeout(100); }
  await expect.poll(visiblePoints).toBeGreaterThan(0);
  for (const direction of [1, -1]) {
    await page.mouse.move(frame.x + (direction > 0 ? 12 : frame.width - 12), frame.y + 90);
    await page.mouse.down();
    await page.mouse.move(frame.x + (direction > 0 ? frame.width - 12 : 12), frame.y + frame.height * 0.75, { steps: 20 });
    await page.mouse.up();
    await expect.poll(visiblePoints).toBeGreaterThan(0);
  }
  await page.screenshot({ path: `test-results/graph-camera-${width}.png` });
  await canvas.evaluate(el => { delete el.dataset.pricingPoint; });
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-pricing-point");
  const pricing = () => canvas.evaluate(el => JSON.parse(el.dataset.pricingPoint!) as { x: number; y: number });
  const start = await pricing();
  const dragFrame = (await canvas.boundingBox())!;
  await page.mouse.move(dragFrame.x + start.x, dragFrame.y + start.y);
  await page.waitForTimeout(900); // force-graph refreshes its drag hit map at most every 800 ms after zooming.
  await page.mouse.down();
  await page.mouse.move(dragFrame.x + dragFrame.width - 5, dragFrame.y + dragFrame.height - 5, { steps: 20 });
  if (width < 900) {
    await expect.poll(async () => Math.hypot((await pricing()).x - start.x, (await pricing()).y - start.y)).toBeLessThan(3);
  } else {
    await expect.poll(async () => Math.abs((await pricing()).y - (dragFrame.height - 196))).toBeLessThan(3);
    const dragged = await pricing(), hints = (await page.locator(".landing-demo-hint").boundingBox())!;
    expect(dragged.x).toBeLessThan(dragFrame.width - 79.5);
    expect(dragFrame.y + dragged.y + 24).toBeLessThan(hints.y);
  }
  await page.mouse.up();
  expect(errors).toEqual([]);
});
