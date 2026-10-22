import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) test(`Dribbble OAuth preview is keyboard reachable at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens/auth?oauth=1");
  await page.getByRole("link", { name: "Pandora home" }).focus();
  for (const provider of ["Google", "GitHub", "Dribbble"]) {
    await page.keyboard.press("Tab");
    const button = page.getByRole("button", { name: `Continue with ${provider}`, exact: true });
    await expect(button).toBeFocused();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const icon = page.getByRole("button", { name: "Continue with Dribbble", exact: true }).locator('[aria-hidden="true"]');
  await expect(icon).toHaveCSS("mask-image", /dribbble.svg/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/dribbble-${width}.png` });
});

test("Dribbble uses the custom provider, read-only scope and Supabase PKCE", async ({ page }) => {
  await page.route("**/auth/v1/authorize?**", route => route.fulfill({ body: "OAuth redirect intercepted" }));
  await page.goto("/tokens/auth?oauth=1");
  const request = page.waitForRequest(request => request.url().includes("/auth/v1/authorize?"));
  await page.getByRole("button", { name: "Continue with Dribbble", exact: true }).click();
  const url = new URL((await request).url());
  expect(url.searchParams.get("provider")).toBe("custom:dribbble");
  expect(url.searchParams.get("scopes")).toBe("public");
  expect(url.searchParams.get("code_challenge_method")?.toLowerCase()).toBe("s256");
  expect(url.searchParams.get("code_challenge")).toBeTruthy();
  const callback = new URL(url.searchParams.get("redirect_to")!);
  expect(callback.pathname).toBe("/auth/callback");
  expect(callback.searchParams.get("next")).toBe("/app");
});
