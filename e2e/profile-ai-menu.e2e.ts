import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("profile menu shows Pandora AI and groups its controls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async route => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    if (name !== "getAiStatus") return route.continue();
    const status = { connected: true, status: "ok", shared: { used: 2, limit: 60 } };
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(status)}\n` });
  });
  await page.goto("/tokens#workspace");
  const profile = page.getByRole("button", { name: "Open profile menu", exact: true });
  await profile.click();
  const menu = page.getByRole("menu");
  expect(await menu.getByRole("menuitem", { name: "Edit profile", exact: true }).locator("img").evaluate(img => parseFloat(getComputedStyle(img.parentElement!).borderRadius) >= img.getBoundingClientRect().width / 2)).toBe(true);
  const ai = menu.getByRole("group", { name: "AI service", exact: true });
  await expect(ai.getByText("Pandora AI", { exact: true })).toBeVisible();
  await expect(ai.getByRole("meter")).toHaveAttribute("aria-valuenow", "58");
  await expect(ai.getByText("58 of 60 uses left today", { exact: true })).toBeVisible();
  const reduce = menu.getByRole("menuitemcheckbox", { name: "Reduce motion", exact: true });
  await expect(reduce).toHaveAccessibleDescription("Pauses animated backgrounds and glows.");
  await reduce.focus();
  await page.keyboard.press("Space");
  await expect(reduce).toBeChecked();
  await expect(menu).toBeVisible();
  await expect(page.locator(".workspace")).toHaveAttribute("data-background-motion", "false");
  const separator = (await menu.getByRole("separator").last().boundingBox())!;
  const signOut = (await menu.getByRole("menuitem", { name: "Sign out (preview)", exact: true }).boundingBox())!;
  expect(signOut.y - separator.y - separator.height).toBeLessThanOrEqual(12);
  await menu.screenshot({ path: `test-results/profile-ai-pandora.png` });
  // Clicking the allowance text, away from the gear, opens Settings too.
  await ai.getByText("58 of 60 uses left today", { exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings).toBeVisible();
  await expect(settings.getByRole("switch", { name: /motion/i })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await profile.click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Reduce motion", exact: true })).toBeChecked();
  await page.getByRole("menuitem", { name: "Learn how AI works on Pandora", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Pandora AI usage", exact: true })).toBeVisible();
});
