import { expect, test } from "@playwright/test";

test("feedback opens from the profile menu, keeps failed drafts and returns focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/tokens#workspace");
  const profile = page.getByRole("button", { name: "Open profile menu" });
  await profile.click();
  await page.getByRole("menuitem", { name: "Feedback", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Feedback", exact: true });
  await expect(dialog).toBeVisible();
  const field = dialog.getByLabel("What could be better?");
  const send = dialog.getByRole("button", { name: "Send feedback", exact: true });
  await expect(send).toBeDisabled();
  const spacing = await dialog.evaluate((el) => {
    const style = getComputedStyle(el.querySelector('[data-popup-body]')!);
    const button = el.querySelector('button[type="submit"]')!;
    return {
      padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
      bottomGap: el.getBoundingClientRect().bottom - button.getBoundingClientRect().bottom,
    };
  });
  expect(spacing.padding).toEqual(["24px", "24px", "24px", "24px"]);
  expect(spacing.bottomGap).toBeCloseTo(24, 0);
  await field.fill("A clearer search would help.");
  await field.press("Tab");
  await expect(send).toBeFocused();
  await send.press("Enter");
  await expect(dialog.getByRole("status")).toHaveText("Sign in to send feedback.");
  await expect(field).toHaveValue("A clearer search would help.");
  const bounds = await dialog.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(profile).toBeFocused();
});
