import { expect, test } from "@playwright/test";

test("thumbnail-less graph cards keep decoded ASCII, including reduced motion", async ({ page }) => {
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
  await expect.poll(() => ascii.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  await expect(ascii).toHaveAttribute("src", /^data:image\/svg\+xml,/);
  expect(await ascii.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});
