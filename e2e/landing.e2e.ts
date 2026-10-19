import { expect, test } from "@playwright/test";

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

  // Hero: the real graph and search over the sample collection; nothing is sent to the server.
  await expect(page.locator(".landing-demo canvas")).toBeVisible({ timeout: 30000 });
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await expect(page.getByLabel("Search the sample collection")).toHaveValue("pricing");
  await expect(page.locator(".landing-demo-hint")).toContainText("matches");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(page.getByLabel("Search the sample collection")).toHaveValue("");

  // How it works: a step button shows its screenshot and logos load from the icon libraries.
  await page.getByRole("button", { name: "Find it again", exact: true }).click();
  await expect(page.locator(".landing-logos")).toBeVisible();
  await expect(page.getByRole("img", { name: "Anthropic" }).first()).toHaveCSS("mask-image", /\.svg/);

  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByRole("dialog", { name: "Send feedback" })).toBeVisible();
  await page.keyboard.press("Escape");

  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("wide screens step How it works with scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".pin-spacer").first()).toBeAttached({ timeout: 15000 });
  // The section pins for 1.8 screens of scroll; halfway through is the second step.
  const how = await page.locator("#how").evaluate(el => el.parentElement!.getBoundingClientRect().top + scrollY);
  await page.evaluate(top => scrollTo(0, top + innerHeight * 0.9), how);
  await expect(page.getByRole("button", { name: "Your AI tags it" })).toHaveAttribute("aria-current", "step");
});

test("reduced motion keeps everything in plain flow and visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  await page.getByRole("heading", { name: "Made for the way you collect" }).scrollIntoViewIfNeeded();
  await expect(page.locator(".landing-stories article").first()).toHaveCSS("opacity", "1");
  // The hero's gradient words are fully revealed and still (D-201).
  await expect(page.locator(".landing-flow")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".landing-flow")).toHaveCSS("filter", "none");
});

test("annotation layout and lighting remain usable with keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.locator(".landing-sky .landing-sky-canvas")).toHaveCount(1);
  const widths = await page.locator(".landing-card").evaluateAll(cards => cards.map(card => card.getBoundingClientRect().width));
  expect(Math.max(...widths)-Math.min(...widths)).toBeLessThan(1);
  await page.getByRole("button", { name: "Your AI tags it" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".landing-globe")).toBeVisible();
  await expect(page.locator(".landing-stage")).toBeHidden();
  await page.locator("#how").screenshot({ path: "test-results/landing-how.png" });
  await page.getByRole("button", { name: "Find it again", exact: true }).click();
  await expect(page.locator(".landing-logos")).toBeVisible();
  await expect(page.locator(".landing-globe")).toBeHidden();
  await page.locator("#how").screenshot({ path: "test-results/landing-find.png" });
  await page.locator(".landing-bento").scrollIntoViewIfNeeded();
  await page.locator(".landing-tile").first().hover();
  await expect(page.locator(".landing-tile").nth(1)).toHaveCSS("--pointer-x", /px/);
  await page.locator(".landing-bento").screenshot({ path: "test-results/landing-bento.png" });
  await expect(page.locator("#stories")).toHaveCSS("border-top-left-radius", "0px");
  await page.locator("footer").screenshot({ path: "test-results/landing-footer.png" });
  await page.locator(".landing-hero").screenshot({ path: "test-results/landing-hero.png" });
});
