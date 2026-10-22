import { expect, test, type Locator } from "@playwright/test";

test.use({ viewport: { width: 390, height: 900 }, hasTouch: true, isMobile: true });

async function tapGlow(target: Locator, ring = false) {
  const box = (await target.boundingBox())!;
  const point = { x: Math.round(box.width * 0.25), y: Math.round(box.height * 0.65) };
  await target.tap({ position: point });
  await expect(target).toHaveAttribute("data-pressed-glow", "");
  const position = await target.evaluate(el => ({ x: parseFloat((el as HTMLElement).style.getPropertyValue("--pointer-x")), y: parseFloat((el as HTMLElement).style.getPropertyValue("--pointer-y")) }));
  expect(Math.abs(position.x - point.x)).toBeLessThan(3);
  expect(Math.abs(position.y - point.y)).toBeLessThan(3);
  await expect.poll(() => target.evaluate((el, ring) => Number(getComputedStyle(el, ring ? "::after" : "::before").opacity), ring)).toBeGreaterThan(ring ? 0.5 : 0.8);
}

test("phone taps light auth buttons at the touch point, then clear without sticky hover", async ({ page }) => {
  await page.goto("/tokens/auth");
  // Keep this visual check local: no credential submission or OAuth navigation.
  await page.evaluate(() => document.addEventListener("click", event => event.preventDefault(), true));
  const signin = page.getByRole("button", { name: "Sign in", exact: true });
  await tapGlow(signin);
  await page.screenshot({ path: test.info().outputPath("signin-tap.png") });
  await expect(signin).not.toHaveAttribute("data-pressed-glow");
  const google = page.getByRole("button", { name: "Continue with Google", exact: true });
  await tapGlow(google, true);
  await page.screenshot({ path: test.info().outputPath("google-tap.png") });
  await expect(google).not.toHaveAttribute("data-pressed-glow");
  await expect.poll(() => google.evaluate(el => Number(getComputedStyle(el, "::after").opacity))).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await tapGlow(google, true);
  expect(await google.evaluate(el => getComputedStyle(el, "::after").animationName)).toBe("none");
});

test("phone landing actions and Add use the same touch feedback", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.addEventListener("click", event => event.preventDefault(), true));
  for (const name of ["Get started", "Log in"]) {
    const button = page.locator(".landing-cta").getByRole("link", { name, exact: true });
    await button.scrollIntoViewIfNeeded();
    await tapGlow(button);
    await expect(button).not.toHaveAttribute("data-pressed-glow");
  }
  const footer = page.getByRole("contentinfo");
  await footer.getByRole("link", { name: "Log in", exact: true }).scrollIntoViewIfNeeded();
  await tapGlow(footer.getByRole("link", { name: "Log in", exact: true }));
  await page.goto("/tokens#workspace");
  await page.getByRole("radio", { name: "Popular", exact: true }).click();
  const add = page.locator(".workspace-add-opener").first();
  await add.scrollIntoViewIfNeeded();
  await tapGlow(add, true);
});

test("public OAuth buttons retain touch feedback", async ({ page }) => {
  await page.goto("/login");
  await page.evaluate(() => document.addEventListener("click", event => event.preventDefault(), true));
  for (const provider of ["Google", "GitHub", "Dribbble"]) {
    const button = page.getByRole("button", { name: `Continue with ${provider}`, exact: true });
    await tapGlow(button, true);
    await expect(button).not.toHaveAttribute("data-pressed-glow");
  }
});
