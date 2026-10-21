import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) test(`3D soap film renders, moves and pauses at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  if (width === 390) await page.addInitScript(() => {
    const native = window.matchMedia.bind(window);
    window.matchMedia = query => query === "(pointer: coarse)" ? { ...native(query), matches: true } as MediaQueryList : native(query);
  });
  const shaderRequests: string[] = [], errors: string[] = [];
  page.on("request", request => { if (request.url().includes("/shaders/bubble")) shaderRequests.push(request.url()); });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/");
  await expect(page.locator(".landing-bubble")).toHaveAttribute("data-bubble-ready", "true", { timeout: 30000 });
  await expect(page.locator(".landing-bubble")).toHaveAttribute("data-bubble-moving", "false");
  const bubble = page.locator(".landing-bubble"), canvas = bubble.locator("canvas");
  await bubble.scrollIntoViewIfNeeded();
  await expect(bubble).toHaveAttribute("data-bubble-ready", "true", { timeout: 30000 });
  await expect(bubble).toHaveAttribute("data-bubble-moving", "true");
  expect(new Set(shaderRequests).size).toBe(4);
  const initialRequests = shaderRequests.length; // development Strict Mode aborts and retries its first mount
  const before = await canvas.screenshot();
  const frame = Number(await canvas.getAttribute("data-frame"));
  await expect.poll(async () => Number(await canvas.getAttribute("data-frame")), { timeout: 15000 }).toBeGreaterThan(frame + 2);
  const after = await canvas.screenshot();
  expect(after.equals(before)).toBe(false);
  expect(await canvas.evaluate(el => (el as HTMLCanvasElement).width * (el as HTMLCanvasElement).height)).toBeLessThanOrEqual(width === 390 ? 260000 : 650000);
  await bubble.screenshot({ path: `test-results/soap-film-${width}.png` });
  await page.locator("h1").scrollIntoViewIfNeeded();
  await expect(bubble).toHaveAttribute("data-bubble-moving", "false");
  const paused = await canvas.getAttribute("data-frame");
  await page.waitForTimeout(250);
  expect(await canvas.getAttribute("data-frame")).toBe(paused);
  await bubble.scrollIntoViewIfNeeded();
  await expect.poll(async () => Number(await canvas.getAttribute("data-frame"))).toBeGreaterThan(Number(paused));
  expect(shaderRequests).toHaveLength(initialRequests); // cached scene, no refetch or recompilation on scrolling back
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(bubble).toHaveAttribute("data-bubble-moving", "false");
  const still = await canvas.getAttribute("data-frame");
  await page.waitForTimeout(250);
  expect(await canvas.getAttribute("data-frame")).toBe(still);
  expect(errors).toEqual([]);
});

for (const failure of ["WebGL", "shader request"]) test(`approved footer fallback survives ${failure} failure`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  if (failure === "shader request") await page.route("**/shaders/bubble*.glsl", route => route.fulfill({ status: 503, body: "Unavailable" }));
  else await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type.includes("webgl")) return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto("/");
  const bubble = page.locator(".landing-bubble");
  await bubble.scrollIntoViewIfNeeded();
  await expect(bubble.locator("canvas")).toHaveAttribute("data-error", /.+/, { timeout: 30000 });
  await expect(bubble).toHaveAttribute("data-bubble-ready", "false");
  await expect(bubble).toHaveCSS("background-image", /radial-gradient/);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Create an account" })).toBeVisible();
});
