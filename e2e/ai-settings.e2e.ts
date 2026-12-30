import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const width of [360, 1280]) test(`Settings shows the included AI, then the connector, and no key form at ${width}px (D-445)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let releaseStatus!: () => void;
  const statusGate = new Promise<void>((resolve) => { releaseStatus = resolve; });
  await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async (route) => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    let result: unknown;
    if (name === "getAiStatus") { await statusGate; result = { connected: true, status: "ok", shared: { used: 3, limit: 60 } }; }
    else if (name === "getConnections") result = { url: "https://pandora.test/api/mcp", apps: [{ clientId: "claude", name: "Claude", host: "claude.ai", canWrite: true, since: "2026-12-30T00:00:00Z" }] };
    else return route.continue();
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  await page.goto("/tokens#workspace");
  await page.getByRole("button", { name: "Open profile menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  const ai = settings.getByRole("region", { name: "AI tagging and search", exact: true });
  await expect(ai).toHaveAttribute("aria-busy", "true");
  releaseStatus();
  await expect(ai).toHaveAttribute("aria-busy", "false");
  await expect(ai.getByText("57 of 60 uses left today", { exact: true })).toBeVisible();
  await expect(ai.getByRole("meter")).toHaveAttribute("aria-valuenow", "57");
  const app = settings.getByRole("region", { name: "Use your own AI app", exact: true });
  await expect(app.getByLabel("Connector address", { exact: true })).toHaveValue("https://pandora.test/api/mcp");
  await expect(app.getByRole("button", { name: "Disconnect Claude, claude.ai", exact: true })).toBeVisible();
  expect((await app.boundingBox())!.y).toBeGreaterThan((await ai.boundingBox())!.y);
  await expect(settings.locator("details, input[type=password], input[type=radio]")).toHaveCount(0);
  await expect(settings.getByText(/API key/i)).toHaveCount(0);
  expect(await settings.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await settings.screenshot({ path: `test-results/ai-settings-${width}.png` });
});
