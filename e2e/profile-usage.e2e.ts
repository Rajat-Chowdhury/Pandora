import { expect, test } from "@playwright/test";

test("profile ring shows real allowance, warns when low and refreshes on opening", async ({ page }) => {
  let used = 48;
  await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async route => {
    if (!route.request().headers()["next-action"]) return route.continue();
    const response = await route.fetch();
    const body = (await response.text()).replaceAll('"connected":false,"shared":null', `"connected":true,"status":"ok","connections":[],"shared":{"used":${used},"limit":60}`);
    await route.fulfill({ response, body });
  });
  await page.goto("/tokens#workspace");
  const profile = page.getByRole("button", { name: "Open profile menu", exact: true });
  await expect(profile.locator("[data-ai-usage-ring]")).toHaveAttribute("stroke-dasharray", "20 100");
  await expect(page.getByText("AI usage is low.", { exact: true })).toBeVisible();
  await expect(page.locator('[data-sonner-toast][data-type="warning"]')).toHaveCSS("backdrop-filter", /blur\(20px\)/);
  await profile.click();
  await expect(page.getByRole("meter", { name: "AI uses remaining" })).toHaveAttribute("aria-valuenow", "12");
  await expect(page.getByText("12 of 60 uses left today", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(profile).toBeFocused();
  used = 60;
  await page.evaluate(() => window.dispatchEvent(new Event("pandora:ai-status")));
  await expect(page.getByText("Pandora AI usage has run out for today.", { exact: true })).toBeVisible();
  await profile.click();
  await expect(page.getByRole("meter", { name: "AI uses remaining" })).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByText("0 of 60 uses left today", { exact: true })).toBeVisible();
  await expect(page.getByText("Pandora AI usage has run out for today.", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Choose AI", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toBeVisible();
  await page.unrouteAll({ behavior: "wait" });
});

test("failed usage reads never show a full allowance", async ({ page }) => {
  await page.goto("/tokens#workspace");
  await page.getByRole("button", { name: "Open profile menu", exact: true }).click();
  await expect(page.getByRole("meter", { name: "AI uses remaining" })).toHaveCount(0);
  await expect(page.getByText("Usage unavailable. Check again when connected.", { exact: true })).toBeVisible();
});
