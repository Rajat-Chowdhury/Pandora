import { expect, test } from "@playwright/test";

test("thumbnail-less graph cards show approved plain text immediately, including reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens#workspace");
  const popular = page.getByRole("radio", { name: "Popular", exact: true });
  await expect(async () => {
    await popular.click();
    await expect(popular).toBeChecked({ timeout: 1000 });
  }).toPass();
  await page.getByRole("searchbox", { name: "Search inspirations", exact: true }).fill("pricing");
  await page.getByRole("searchbox", { name: "Search inspirations", exact: true }).press("Enter");
  const card = page.locator("[data-node-preview]");
  await expect(card).toBeVisible();
  const ascii = card.locator("[data-ascii-thumbnail]");
  await expect(ascii).toBeVisible();
  await expect(ascii.locator("pre")).not.toBeEmpty();
  await expect(ascii).toHaveAttribute("data-ascii-id", /\d{2}-\d{2}-\d{2}/);
  expect(await ascii.locator("pre").evaluate(el => el.textContent!.split("\n").every(row => row.length === 120))).toBe(true);
  expect(await ascii.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});
