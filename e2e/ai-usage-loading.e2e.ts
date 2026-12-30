import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const panel of ["Settings", "Pandora AI usage"]) for (const warm of [false, true]) test(`${panel} uses ${warm ? "confirmed data immediately" : "a skeleton during a slow first read"}`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let blocked = !warm;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async route => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    if (manifest.node[action]?.exportedName !== "getAiStatus") return route.continue();
    if (blocked) await gate;
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify({ connected: true, status: "ok", shared: { used: 2, limit: 60 }, connections: [] })}\n` });
  });
  try {
    await page.goto("/tokens#workspace");
    await page.getByRole("button", { name: "Open profile menu", exact: true }).click();
    if (warm) {
      await expect(page.getByRole("menu").getByRole("meter")).toHaveAttribute("aria-valuenow", "58");
      blocked = true;
    }
    await page.getByRole("menuitem", { name: panel === "Settings" ? "Settings" : "Learn how AI works on Pandora", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: panel, exact: true });
    const skeleton = dialog.getByRole("status", { name: "Loading AI usage", exact: true });
    if (warm) {
      await expect(dialog.getByText("58 of 60 uses left today", { exact: true })).toBeVisible();
      await expect(skeleton).toHaveCount(0);
    } else {
      await expect(skeleton).toBeVisible();
      await expect(skeleton.locator('[aria-hidden="true"]')).toHaveCSS("animation-name", "none");
      await expect(dialog.getByRole("meter")).toHaveCount(0);
      await dialog.screenshot({ path: `test-results/${panel === "Settings" ? "settings" : "usage"}-skeleton.png` });
    }
    release();
    await expect(dialog.getByText("58 of 60 uses left today", { exact: true })).toBeVisible();
    await expect(skeleton).toHaveCount(0);
  } finally { release(); }
});
