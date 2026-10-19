import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("dock aura moves and responds to reduced motion and the motion setting", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/tokens", async (route) => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    if (manifest.node[action]?.exportedName !== "previewLink") return route.continue();
    await gate;
    await route.fulfill({ contentType: "text/x-component", body: '0:{"a":"$@1","f":"","b":"development"}\n1:{"error":"Preview unavailable."}\n' });
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/tokens#workspace");
  const popular = page.getByRole("radio", { name: "Popular", exact: true });
  await expect(async () => {
    await popular.click();
    await expect(popular).toBeChecked({ timeout: 1000 });
  }).toPass();
  const field = page.locator(".workspace-dock-shell [data-mesh-field]");
  await expect(field).toHaveCount(0);
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await page.getByPlaceholder(/Paste links/).fill("https://example.com/reference");
  await page.getByPlaceholder(/Paste links/).press("Enter");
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
  release();
  await expect(field).toHaveCount(0);
});
