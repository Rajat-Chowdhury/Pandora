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
