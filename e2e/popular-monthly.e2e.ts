import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) test(`community discovery is opt-in and handles failed preference writes at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let fail = true;
  const changes: boolean[] = [];
  await page.route("**/tokens", async route => {
    const id = route.request().headers()["next-action"];
    if (!id) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[id]?.exportedName;
    let result;
    if (name === "getDiscoveryPreference") result = { enabled: false };
    else if (name === "setDiscoveryPreference") {
      changes.push(JSON.parse(route.request().postData() || "[]")[0]);
      result = fail ? { error: "Sample preference failed" } : {};
    } else return route.continue();
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  await page.goto("/tokens#workspace");
  await page.getByRole("button", { name: "Open profile menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Edit profile", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Profile", exact: true });
  const toggle = editor.getByRole("switch", { name: "Contribute to Popular", exact: true });
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toBeChecked();
  await toggle.scrollIntoViewIfNeeded();
  await expect(editor.getByText(/Off by default/)).toBeVisible();
  await toggle.focus(); await page.keyboard.press("Space");
  await expect(page.getByText("Sample preference failed", { exact: true })).toBeVisible();
  await expect(toggle).not.toBeChecked();
  fail = false;
  await toggle.click(); await expect(toggle).toBeChecked();
  await toggle.click(); await expect(toggle).not.toBeChecked();
  expect(changes).toEqual([true, true, false]);
  await editor.screenshot({ path: `test-results/discovery-preference-${width}.png` });
});

test("Popular adds reviewed monthly discoveries to the curated launch graph", async ({ page }) => {
  await page.route("**/api/popular", route => route.fulfill({ json: { resources: [{ url: "https://example.com/reviewed", title: "Reviewed community resource", description: "Public page description", tags: ["motion"] }] } }));
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview", exact: true });
  await workspace.getByRole("radio", { name: "Popular", exact: true }).click();
  await expect(workspace.getByRole("link", { name: "Reviewed community resource", exact: true })).toHaveCount(1);
  await expect(workspace.getByRole("link", { name: "Bento by AB", exact: true })).toHaveCount(1);
});

test("Popular still opens the curated collection when the monthly endpoint is unavailable", async ({ page }) => {
  await page.route("**/api/popular", route => route.fulfill({ status: 503, json: { error: "Unavailable" } }));
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview", exact: true });
  await workspace.getByRole("radio", { name: "Popular", exact: true }).click();
  await expect(workspace.getByRole("link", { name: "Bento by AB", exact: true })).toHaveCount(1);
  await expect(workspace.getByRole("status", { name: "Loading Popular", exact: true })).toHaveCount(0);
});
