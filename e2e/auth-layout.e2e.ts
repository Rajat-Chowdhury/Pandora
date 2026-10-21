import { expect, test } from "@playwright/test";

for (const width of [360, 768, 1280]) test(`auth layout at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/login?next=%2Fapp");
  const google = page.locator(".auth-social");
  await expect(google).toBeVisible();
  await expect(google.locator("iframe")).toHaveCount(0);
  await expect(google.getByRole("button", { name: "Continue with Google", exact: true })).toHaveClass(/workspace-add-opener glow-ring/);
  const submit = (await page.getByRole("button", { name: "Sign in", exact: true }).boundingBox())!;
  const social = (await google.boundingBox())!;
  expect(social.y).toBeGreaterThan(submit.y + submit.height);
  await expect(page.locator('.auth-form input[name="next"]').first()).toHaveValue("/app");
  await expect(page.locator(".auth-page .workspace-empty-aura canvas")).toBeVisible();
  await expect(page.locator(".auth-page .workspace-empty-aura [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/auth-${width}.png` });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".auth-page .workspace-empty-aura [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "false");
});

test("Google button is generic without third-party scripts and keeps its coloured icon and destination", async ({ page }) => {
  await page.route("https://accounts.google.com/gsi/client*", route => route.abort());
  await page.goto("/login?next=%2Fapp");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeVisible();
  await expect(google.locator("img")).toHaveAttribute("src", /google\.svg/);
  await expect(page.locator('.auth-social input[name="next"]')).toHaveValue("/app");
});

test("auth modes replace history so Back returns to the landing page", async ({ page }) => {
  await page.goto("/");
  await page.locator(".landing-header").getByRole("link", { name: "Log in", exact: true }).click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("link", { name: "Create an account", exact: true }).click();
    await expect(page).toHaveURL(/\/signup$/);
    await page.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
  }
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(page.locator("h1")).toBeVisible();
});

test("auth mode switches preserve the destination", async ({ page }) => {
  await page.goto("/login?next=%2Fapp%3Fshow%3Dfavorites");
  await page.getByRole("link", { name: "Create an account", exact: true }).click();
  await expect(page.locator('.auth-social input[name="next"]')).toHaveValue("/app?show=favorites");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page.locator('.auth-social input[name="next"]')).toHaveValue("/app?show=favorites");
});
