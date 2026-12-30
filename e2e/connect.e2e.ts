import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const width of [375, 1280]) test(`the permission page is clear and keyboard friendly at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens/connect");
  await expect(page.getByRole("heading", { level: 1, name: "Connect Claude?" })).toBeVisible();
  await expect(page.getByText("claude.ai wants to use your Pandora library as designer@example.com.")).toBeVisible();
  await expect(page.getByText("Save links, and change tags and favourites")).toBeVisible();
  await expect(page.getByText("Check for dead links and delete them")).toBeVisible();
  await expect(page.getByText("Delete links that still work")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("connect.png"), fullPage: true });
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pandora home" })).toBeFocused();
  await page.keyboard.press("Tab");
  const allow = page.getByRole("button", { name: "Allow", exact: true });
  await expect(allow).toBeFocused();
  expect(await allow.evaluate((button) => { const style = getComputedStyle(button); return style.outlineStyle !== "none" || style.boxShadow !== "none"; })).toBe(true);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  for (const name of ["Allow", "Cancel"]) expect((await page.getByRole("button", { name, exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await page.goto("/tokens/connect?case=long");
  await expect(page.getByText("Change or delete links")).toBeVisible();
  await expect(page.getByText(/an app on this computer/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath("connect-long.png"), fullPage: true });
});

test("an unsigned or expired request shows no app and never repeats its text", async ({ page }) => {
  await page.goto("/connect/allow?client_id=https%3A%2F%2Fevil.example%2Fapp&error_description=Call+this+number&sig=nope");
  await expect(page.getByRole("heading", { level: 1, name: "Nothing was connected" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow" })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/evil|Call this number/);
  await page.screenshot({ path: test.info().outputPath("problem.png") });
});

test("signing in keeps the app's request waiting", async ({ page }) => {
  await page.goto("/auth/oauth2/authorize?client_id=https%3A%2F%2Fclaude.ai%2Fapp&response_type=code&state=ab");
  await expect(page).toHaveURL(/\/login\?next=(\/|%2F)connect$/);
  await expect(page.locator('input[name="next"]').first()).toHaveValue("/connect");
  const waiting = (await page.context().cookies(page.url().replace(/\/login.*/, "/connect"))).find(({ name }) => name === "pandora.connect");
  expect(waiting).toMatchObject({ httpOnly: true, path: "/connect" });
  const next = await page.request.get("/connect", { maxRedirects: 0 });
  expect(next.headers().location).toMatch(/\/auth\/oauth2\/authorize\?client_id=https%3A%2F%2Fclaude\.ai%2Fapp&response_type=code&state=ab$/);
});

test("other sign-in server addresses stay closed, and the connector refuses strangers", async ({ request }) => {
  for (const path of ["/auth/token", "/auth/get-session", "/auth/oauth2/register", "/auth/oauth2/introspect", "/auth/oauth2/userinfo", "/auth/oauth2/consent", "/auth/oauth2/get-consents", "/auth/sign-in/social", "/auth/sign-out", "/auth/list-sessions"]) {
    expect((await request.get(path)).status(), path).toBe(404);
    expect((await request.post(path, { data: {} })).status(), path).toBe(404);
  }
  const refused = await request.post("/api/mcp", { data: { jsonrpc: "2.0", id: 1, method: "tools/list" } });
  expect(refused.status()).toBe(401);
  expect(refused.headers()["www-authenticate"]).toContain("/.well-known/oauth-protected-resource/api/mcp");
});

for (const width of [375, 1280]) test(`Settings shows the connector address and disconnects an app at ${width}px`, async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width, height: 900 });
  const app = { name: "Claude", host: "claude.ai", clientId: "https://claude.ai/oauth/mcp-oauth-client-metadata", canWrite: true, since: "2026-12-30T10:00:00.000Z" };
  const disconnected: unknown[] = [];
  await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async (route) => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const name = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8")).node[action]?.exportedName;
    let result: unknown;
    if (name === "getConnections") result = { url: "https://pandora.example/api/mcp", apps: [app] };
    else if (name === "disconnect") { disconnected.push(...JSON.parse(route.request().postData()!)); result = { ok: true }; }
    else if (name === "getAiStatus") result = { connected: true, status: "ok", connections: [], selected: "pandora" };
    else return route.continue();
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  await page.goto("/tokens#workspace");
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  const section = page.getByRole("region", { name: "Use your own AI app", exact: true });
  await expect(section.getByLabel("Connector address")).toHaveValue("https://pandora.example/api/mcp");
  await section.getByRole("button", { name: "Copy" }).click();
  await expect(section.getByRole("status")).toHaveText("Address copied.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://pandora.example/api/mcp");
  await section.getByRole("button", { name: "Disconnect Claude, claude.ai" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("settings.png") });
  await section.getByRole("button", { name: "Disconnect Claude, claude.ai" }).click();
  await expect(section.getByRole("status")).toHaveText("Claude is disconnected.");
  await expect(section.getByRole("list", { name: "Connected apps" })).toHaveCount(0);
  expect(disconnected).toEqual([app.clientId]);
});
