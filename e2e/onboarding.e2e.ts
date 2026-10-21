import { expect, test } from "@playwright/test";

// /tokens/welcome renders the first-run flow without an account (D-196); saving fails there by design.
test("onboarding is keyboard-reachable and calm under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens/welcome");
  await expect(page.getByRole("heading", { name: "Make Pandora yours." })).toBeVisible();
  await expect(page.getByText("AI is built in", { exact: true })).toBeVisible();
  const step = page.locator("main form");
  await expect(step).toHaveCSS("animation-name", "none");

  const name = page.getByLabel("Display name");
  await expect(name).toHaveValue("Ada Lovelace");
  await name.focus();
  await page.keyboard.press("Tab"); // Show others
  await page.keyboard.press("Tab"); // the picked picture
  await expect(page.getByRole("radio", { name: "Picture 1" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Picture 2" })).toBeChecked();
  await expect(page.locator("label:has(input:checked)")).toHaveCSS("outline-style", "solid");
  // Interests share the first page with name and picture (D-276), then Continue.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Motion" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Motion" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Open Pandora" })).toBeVisible();
});
