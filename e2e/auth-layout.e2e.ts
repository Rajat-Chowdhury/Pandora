import { expect, test } from "@playwright/test";

for (const width of [360, 768, 1280]) test(`auth layout at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/login?next=%2Fapp");
  const google = page.locator(".auth-social");
  await expect(google).toBeVisible();
  const frame = page.locator('.auth-google iframe');
  if (await frame.count()) {
    await expect(frame).toHaveAttribute("src", /theme=outline_dark/);
    await expect(frame).toHaveCSS("color-scheme", "light");
  }
  const submit = (await page.getByRole("button", { name: "Sign in", exact: true }).boundingBox())!;
  const social = (await google.boundingBox())!;
  expect(social.y).toBeGreaterThan(submit.y + submit.height);
  await expect(page.locator('.auth-form input[name="next"]').first()).toHaveValue("/app");
  await expect(page.locator(".auth-glow canvas")).toBeVisible();
  await expect(page.locator(".auth-glow [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/auth-${width}.png` });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".auth-glow [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "false");
});

test("Google redirect fallback keeps its coloured icon and safe destination", async ({ page }) => {
  await page.route("https://accounts.google.com/gsi/client*", route => route.abort());
  await page.goto("/login?next=%2Fapp");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeVisible();
  await expect(google.locator("img")).toHaveAttribute("src", /google\.svg/);
  await expect(page.locator('.auth-social input[name="next"]')).toHaveValue("/app");
});
