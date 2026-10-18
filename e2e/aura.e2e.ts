import { expect, test } from "@playwright/test";

test("dock aura moves and responds to reduced motion and the motion setting", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/tokens#workspace");
  const popular = page.getByRole("radio", { name: "Popular", exact: true });
  await expect(async () => {
    await popular.click();
    await expect(popular).toBeChecked({ timeout: 1000 });
  }).toPass();
  const field = page.locator(".workspace-dock-shell [data-mesh-field]");
  await expect(field).toHaveAttribute("data-mesh-moving", "true");
  await expect.poll(() => field.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeGreaterThan(1.12);
  const before = await field.evaluate((el) => getComputedStyle(el).transform);
  await expect.poll(() => field.evaluate((el) => getComputedStyle(el).transform)).not.toBe(before);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(field).toHaveAttribute("data-mesh-moving", "false");
  await expect(field).toHaveCSS("transform", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(field).toHaveAttribute("data-mesh-moving", "true");
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  await page.getByRole("switch", { name: "Background motion" }).uncheck();
  await expect(field).toHaveAttribute("data-mesh-moving", "false");
  await expect(field).toHaveCSS("transform", "none");
});
