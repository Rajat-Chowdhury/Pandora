import { expect, test } from "@playwright/test";
import samples from "../lib/landing-samples.json";

for (const width of [360, 1280]) test(`landing at ${width}px: real demo, steps, footer actions, no overflow`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const errors: string[] = [];
  const writes: string[] = [];
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => { if (request.method() === "POST") writes.push(request.url()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everything you noticed, finally in one place.");
  await expect(page.getByRole("banner").getByRole("link", { name: "Get started" })).toHaveAttribute("href", "/signup");

  const demo = (await page.locator(".landing-demo").boundingBox())!;
  expect(demo.height / demo.width).toBeCloseTo(width === 360 ? 2 : 10 / 16, 1);

  // Hero: the real graph and search over the sample collection; nothing is sent to the server.
  await expect(page.locator(".landing-demo canvas")).toBeVisible({ timeout: 30000 });
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await expect(page.getByLabel("Search the sample collection")).toHaveValue("pricing");
  await expect(page.locator(".landing-demo-dock")).toHaveAttribute("data-loading", "true");
  const hint = (await page.locator(".landing-demo-hint").boundingBox())!;
  expect(hint.y + hint.height).toBeLessThan((await page.locator(".landing-search").boundingBox())!.y);
  await expect(page.locator(".landing-demo-hint")).toContainText("matches");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(page.getByLabel("Search the sample collection")).toHaveValue("");

  if (width === 360) await page.locator(".landing-demo-wrap").screenshot({ path: "test-results/landing-mobile.png" });

  // How it works: a step button takes visitors to the real local search composer.
  if (width <= 899) await page.locator("#how-find").scrollIntoViewIfNeeded();
  else await page.getByRole("button", { name: "Find it again", exact: true }).click();
  await expect(page.locator("#how-find")).toBeVisible();
  await expect(page.locator("#how-find").getByRole("searchbox")).toHaveValue("motion");

  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Get started", exact: true })).toHaveAttribute("href", "/signup");
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Log in", exact: true })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("contentinfo").getByRole("button", { name: "Send feedback" })).toHaveCount(0);

  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("wide screens step How it works with scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".pin-spacer").first()).toBeAttached({ timeout: 15000 });
  await page.locator("#how-tag").scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Your AI tags it" })).toHaveAttribute("aria-current", "step");
  const copyTop = await page.locator(".landing-how-copy").evaluate(el => el.getBoundingClientRect().top);
  await page.locator("#how-find").scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Find it again", exact: true })).toHaveAttribute("aria-current", "step");
  expect(await page.locator(".landing-how-copy").evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(copyTop, 0);
  await page.locator("#how-save").scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Save a link", exact: true })).toHaveAttribute("aria-current", "step");
});

test("reduced motion keeps everything in plain flow and visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  await page.getByRole("heading", { name: "Made for the way you collect" }).scrollIntoViewIfNeeded();
  await expect(page.locator(".landing-stories article").first()).toHaveCSS("opacity", "1");
  await expect(page.locator(".landing-footer-title")).toHaveCSS("animation-name", "none");
  // The hero's gradient words are fully revealed and still (D-201).
  await expect(page.locator(".landing-flow")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".landing-flow")).toHaveCSS("filter", "none");
  await expect(page.locator(".landing-flow")).not.toHaveCSS("background-image", "none");
});

test("annotation layout and lighting remain usable with keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  // D-422: the headless browser renders WebGL in software, so it gets the captured still image.
  await expect(page.locator(".landing-sky")).toHaveAttribute("data-sky", "image");
  await expect(page.locator(".landing-sky img")).toHaveJSProperty("complete", true);
  const widths = await page.locator(".landing-card").evaluateAll(cards => cards.map(card => card.getBoundingClientRect().width));
  expect(Math.max(...widths)-Math.min(...widths)).toBeLessThan(1);
  await page.getByRole("button", { name: "Your AI tags it" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#how-tag")).toBeVisible();
  await expect(page.locator("#how-save")).toBeVisible();
  await page.locator("#how").screenshot({ path: "test-results/landing-how.png" });
  await page.getByRole("button", { name: "Find it again", exact: true }).click();
  await expect(page.locator("#how-find")).toBeVisible();
  await expect(page.locator("#how-tag")).toBeVisible();
  await page.locator("#how").screenshot({ path: "test-results/landing-find.png" });
  await page.locator(".landing-bento").scrollIntoViewIfNeeded();
  await page.locator(".landing-tile").first().hover();
  await expect(page.locator(".landing-tile").nth(1)).toHaveCSS("--pointer-x", /px/);
  await page.locator(".landing-bento").screenshot({ path: "test-results/landing-bento.png" });
  await expect(page.locator("#stories")).toHaveCSS("border-top-left-radius", "0px");
  await page.locator("footer").screenshot({ path: "test-results/landing-footer.png" });
  await page.locator(".landing-hero").screenshot({ path: "test-results/landing-hero.png" });
  for (const selector of ["#cards-title", "#features-title", "#stories-title", ".landing-footer-title"]) {
    await page.locator(selector).screenshot({ path: `test-results/heading-${selector.replace(/[.#]/g, "")}.png` });
  }
});

test("demo captures wheel zoom only inside the graph", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/");
  const surface = page.locator(".landing-demo-canvas");
  await surface.scrollIntoViewIfNeeded();
  await expect(surface.locator("canvas")).toBeVisible();
  await expect(surface.getByRole("status")).toHaveCount(0);
  const zoom = () => surface.evaluate(el => Array.from(el.querySelectorAll("*")).map(node => (node as HTMLElement & { __zoom?: { k: number } }).__zoom?.k).find(value => value !== undefined));
  await expect.poll(zoom).toBeDefined();
  const top = await page.evaluate(() => scrollY);
  const box = (await surface.boundingBox())!;
  await page.mouse.move(box.x + 12, box.y + 12); // The gutter stays clear of hover cards, which scroll independently.
  const initial = (await zoom())!;
  await page.mouse.wheel(0, -400);
  await expect.poll(zoom).toBeGreaterThan(initial);
  await page.waitForTimeout(250);
  expect(await zoom()).toBeGreaterThan(initial);
  expect(await page.evaluate(() => scrollY)).toBe(top);
  await page.mouse.move(8, 350);
  await page.mouse.wheel(0, 400);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top);
});

test("focused demo card keeps ASCII when a local thumbnail fails", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/landing-thumbnails/**", route => route.abort());
  await page.goto("/");
  await expect(page.locator(".landing-demo canvas")).toBeVisible();
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await page.locator(".landing-demo-hint button").first().click();
  const card = page.locator("[data-node-preview]");
  await expect(card).toBeVisible();
  await expect(card.locator("[data-ascii-thumbnail]")).toBeVisible();
  await expect(card.getByRole("link", { name: "Open", exact: true })).toBeVisible();
});

test("header keeps dark glass at the top and button glow spreads across the pill", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(header).toHaveCSS("backdrop-filter", /blur\(20px\)/);
  await expect(header).toHaveCSS("border-bottom-width", "0px");
  const button = page.getByRole("main").getByRole("link", { name: "Get started" });
  await button.hover();
  expect(await button.evaluate(el => parseFloat(getComputedStyle(el, "::before").width) / el.clientWidth)).toBeGreaterThan(.85);
  await page.evaluate(() => scrollTo(0, 400));
  await expect(header).toHaveCSS("backdrop-filter", /blur\(20px\)/);
  await expect(header).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(header).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(header).toHaveCSS("backdrop-filter", /blur\(20px\)/);
});

test("a decoded preview replaces the small graph card as well as its popup", async ({ page }) => {
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: [CanvasImageSource, ...number[]]) {
      const source = args[0];
      if (source instanceof HTMLImageElement && source.src.includes("/landing-thumbnails/") || source instanceof HTMLCanvasElement && source.dataset.previewFrame) this.canvas.dataset.previewFrame = "true";
      return Reflect.apply(draw, this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await page.locator(".landing-demo-hint button").first().click();
  await expect(page.locator('[data-node-preview] img[src*="landing-thumbnails"]')).toHaveCSS("opacity", "1");
  await expect(page.locator(".landing-demo-canvas canvas")).toHaveAttribute("data-preview-frame", "true");
  const input = page.getByLabel("Search the sample collection");
  await input.focus();
  await expect(input).toHaveCSS("outline-style", "none");
});

test("footer heading plays the initial hero sweep when scrolled into view", async ({ page }) => {
  await page.goto("/");
  const title = page.locator(".landing-footer-title");
  await expect(title).not.toHaveAttribute("data-sweep");
  const word = page.locator("#cards-title .landing-sweep");
  await word.scrollIntoViewIfNeeded();
  await expect(word).toHaveAttribute("data-sweep", "");
  await expect(word).toHaveCSS("animation-name", "gradient-sweep");
  await title.scrollIntoViewIfNeeded();
  await expect(title).toHaveAttribute("data-sweep", "");
  await expect(title).toHaveCSS("animation-name", "gradient-sweep");
  await expect.poll(() => title.evaluate(el => Math.abs(parseFloat(getComputedStyle(el).backgroundPositionX))), { timeout: 5000 }).toBeLessThan(.001);
  await expect.poll(() => title.evaluate(el => el.getAnimations().filter(animation => animation.playState === "running").length)).toBe(0);
  await page.evaluate(() => scrollTo(0, 0));
  await title.scrollIntoViewIfNeeded();
  expect(await title.evaluate(el => el.getAnimations().filter(animation => animation.playState === "running").length)).toBe(0);
});

test.describe("touch landing layouts", () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const width of [320, 390, 768, 1024]) test(`phone/tablet at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1024 });
    await page.goto("/");
    await expect(page.locator(".landing-demo canvas")).toBeVisible({ timeout: 30000 });
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    const search = page.locator(".landing-search");
    const screen = (await page.locator(".landing-demo").boundingBox())!;
    const input = (await search.boundingBox())!;
    expect(input.x).toBeGreaterThanOrEqual(screen.x);
    expect(input.x + input.width).toBeLessThanOrEqual(screen.x + screen.width);
    await expect(page.getByRole("banner").getByRole("link", { name: "Get started" })).toHaveCSS("min-height", "44px");
    for (const selector of ["#cards-title", "#features-title", "#stories-title"]) {
      const word = page.locator(selector + " .landing-sweep");
      await word.scrollIntoViewIfNeeded();
      await expect(word).toHaveAttribute("data-sweep", "");
    }
    const next = page.getByRole("button", { name: "Next story" });
    if (width <= 600) await expect(next).toBeHidden();
    else {
      await expect(next).toBeVisible();
      await next.click();
      await expect.poll(() => page.locator(".landing-stories").evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const bento = page.locator(".landing-bento");
    await bento.scrollIntoViewIfNeeded();
    await expect(page.locator(".landing-tile").last()).toHaveCSS("opacity", "1");
    const columns = await bento.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    expect(columns).toBe(2);
    const tiles = await bento.locator(":scope > *").evaluateAll(tiles => tiles.map(tile => tile.getBoundingClientRect().width));
    expect(Math.min(...tiles)).toBeGreaterThan(130);
    await bento.screenshot({ path: `test-results/landing-touch-${width}.png` });
  });
});

test("demo loads only local visible-node thumbnails after zoom", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests: string[] = [];
  page.on("request", request => { if (request.url().includes("/landing-thumbnails/") && ![13, 11, 14, 37].some(index => new URL(request.url()).pathname === samples[index].image)) requests.push(request.url()); });
  await page.route("https://cdn.collectui.com/**", () => { throw new Error("Landing demo must use frozen local thumbnails"); });
  await page.goto("/");
  await page.locator(".landing-demo").scrollIntoViewIfNeeded();
  await expect(page.locator(".landing-demo canvas")).toBeVisible();
  await page.waitForTimeout(2500);
  expect(requests).toHaveLength(0);
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await expect.poll(() => requests.length, { timeout: 10000 }).toBeGreaterThan(0);
  expect(requests.length).toBeLessThan(50);
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(page.locator("[data-zoom-preview]")).toHaveCount(0);
});

test("AI tile mesh mounts in view, stops off screen and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const tile = page.locator(".landing-tile-ai");
  await expect(tile.locator("[data-mesh-field]")).toHaveCount(0);
  await tile.scrollIntoViewIfNeeded();
  await expect(tile.locator("[data-mesh-field]")).toHaveAttribute("data-mesh-moving", "false");
  await expect(tile.locator("canvas")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(tile.locator("[data-mesh-field]")).toHaveAttribute("data-mesh-moving", "true");
  await tile.screenshot({ path: "test-results/landing-ai-mesh.png" });
  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect(tile.locator("[data-mesh-field]")).toHaveCount(0);
});

test("footer bubble renders a smooth sphere and respects reduced motion", async ({ page }) => {
  await page.addInitScript(() => {
    const Native = IntersectionObserver;
    window.IntersectionObserver = class extends Native {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super((entries, observer) => {
          const latest = entries.at(-1)!;
          // Browsers can batch the initial off-screen entry with a rapid scroll into view.
          if (latest.target.classList.contains("landing-bubble") && latest.isIntersecting) {
            callback([{ ...latest, isIntersecting: false, intersectionRatio: 0 }, ...entries], observer);
          } else callback(entries, observer);
        }, options);
      }
    };
  });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const bubble = page.locator(".landing-bubble");
  await expect(bubble).toHaveAttribute("data-bubble-ready", "true", { timeout: 30000 });
  await bubble.scrollIntoViewIfNeeded();
  await expect(bubble).toHaveAttribute("data-bubble-ready", "true", { timeout: 30000 });
  const canvas = bubble.locator("canvas");
  await expect(canvas).toHaveAttribute("data-bubble-renderer", "three");
  await expect(bubble).toHaveAttribute("data-bubble-moving", "false");
  const frame = await canvas.getAttribute("data-frame");
  await page.waitForTimeout(250);
  expect(await canvas.getAttribute("data-frame")).toBe(frame);
  await bubble.screenshot({ path: "test-results/landing-bubble-still.png" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await bubble.scrollIntoViewIfNeeded();
  await expect(bubble).toHaveAttribute("data-bubble-moving", "true");
  await expect.poll(() => canvas.getAttribute("data-frame"), { timeout: 15000 }).not.toBe(frame);
  await bubble.scrollIntoViewIfNeeded();
  await expect(bubble).toHaveAttribute("data-bubble-ready", "true");
  await bubble.screenshot({ path: "test-results/landing-bubble-moving.png" });
  expect(await canvas.evaluate(el => (el as HTMLCanvasElement).width * (el as HTMLCanvasElement).height)).toBeLessThanOrEqual(650000);
  await page.locator("h1").scrollIntoViewIfNeeded();
  await expect(bubble).toHaveAttribute("data-bubble-moving", "false");
  const paused = await canvas.getAttribute("data-frame");
  await page.waitForTimeout(250);
  expect(await canvas.getAttribute("data-frame")).toBe(paused);
  expect(errors).toEqual([]);
});

test("hovering a node loads its thumbnail without zooming", async ({ page }) => {
  await page.addInitScript(() => {
    const arc = CanvasRenderingContext2D.prototype.arc;
    CanvasRenderingContext2D.prototype.arc = function (...args: Parameters<typeof arc>) {
      if (args[2] === 3.2 && this.canvas.closest(".landing-demo-canvas")) {
        const p = new DOMPoint(args[0], args[1]).matrixTransform(this.getTransform());
        const x = p.x * this.canvas.clientWidth / this.canvas.width;
        const y = p.y * this.canvas.clientHeight / this.canvas.height;
        const points = JSON.parse(this.canvas.dataset.itemPoints ?? "[]");
        points.push({ x, y });
        this.canvas.dataset.itemPoints = JSON.stringify(points.slice(-50));
      }
      return Reflect.apply(arc, this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 1000 });
  const requests: string[] = [];
  page.on("request", request => { if (request.url().includes("/landing-thumbnails/") && ![13, 11, 14, 37].some(index => new URL(request.url()).pathname === samples[index].image)) requests.push(request.url()); });
  await page.goto("/");
  const surface = page.locator(".landing-demo-canvas");
  await surface.scrollIntoViewIfNeeded();
  const canvas = surface.locator("canvas");
  await expect(canvas).toHaveAttribute("data-item-points");
  const zoom = () => surface.evaluate(el => Array.from(el.querySelectorAll("*")).map(node => (node as HTMLElement & { __zoom?: { k: number } }).__zoom?.k).find(value => value !== undefined));
  await expect.poll(zoom).toBeLessThan(2.4);
  expect(requests).toHaveLength(0);
  const box = (await canvas.boundingBox())!;
  const points: { x: number; y: number }[] = JSON.parse((await canvas.getAttribute("data-item-points"))!);
  const card = page.locator("[data-node-preview]");
  for (const point of points.filter(p => p.x > 40 && p.x < box.width - 40 && p.y > 80 && p.y < box.height - 160)) {
    await page.mouse.move(box.x + point.x, box.y + point.y);
    try { await card.waitFor({ state: "visible", timeout: 250 }); break; } catch { /* Try another visible dot if a nearby tag wins the hit. */ }
  }
  await expect(card).toBeVisible();
  await expect(card.locator('img[src*="landing-thumbnails"]')).toHaveCSS("opacity", "1");
  expect(requests.length).toBeGreaterThan(0);
  expect(await zoom()).toBeLessThan(2.4);
});
