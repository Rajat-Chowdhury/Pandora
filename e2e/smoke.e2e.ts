import { expect, test } from "@playwright/test";

test("home and tokens pages render in dark mode", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "DesignKit" })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(18, 18, 17)");

  await page.getByRole("link", { name: "View tokens" }).click();
  await expect(page.getByRole("heading", { name: "Tokens" })).toBeVisible();
});
