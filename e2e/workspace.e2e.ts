import { expect, test } from "@playwright/test";

test("workspace dock and profile panels work with a keyboard", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  await expect(workspace.getByRole("toolbar", { name: "Canvas tools" })).toBeVisible();
  await expect(workspace.getByRole("button", { name: "Reset view", exact: true })).toBeVisible();
  await expect(workspace.getByRole("button", { name: /^Zoom (in|out)$/ })).toHaveCount(0);
  await expect(workspace.getByText("100%", { exact: true })).toHaveCount(0);
  const profile = workspace.getByRole("button", { name: "Open profile menu" });
  await profile.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Profile", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Profile", exact: true })).toBeVisible();
  await expect(page.getByText("preview@example.com", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(profile).toBeFocused();
  await profile.click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await workspace.getByRole("button", { name: "Add new" }).click();
  await expect(page.getByRole("dialog", { name: "Add inspiration" })).toBeVisible();
  await expect(page.getByLabel("Link URL")).toBeVisible();
  await page.keyboard.press("Escape");
  await workspace.getByRole("button", { name: "Filters" }).click();
  await expect(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
});

test("workspace fits mobile and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const dock = workspace.getByRole("toolbar", { name: "Canvas tools" });
  await expect(dock).toBeVisible();
  const bounds = await dock.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
  await workspace.getByRole("button", { name: "Add new" }).click();
  const dialog = page.getByRole("dialog", { name: "Add inspiration" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("animation-name", "none");
  await expect(dialog).toHaveCSS("transition-property", "none");
  await expect(page.getByLabel("Link URL")).toBeFocused(); // real capture dialog: paste-and-go
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Close", exact: true })).toBeFocused(); // focus stays trapped
});
