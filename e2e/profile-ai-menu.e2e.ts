import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const cases = [
  { provider: null, model: null, label: "Pandora AI" },
  { provider: "gemini", model: "gemini-2.5-flash", label: "Gemini" },
  { provider: "openai", model: "gpt-4.1-mini", label: "OpenAI" },
  { provider: "anthropic", model: "claude-sonnet-4", label: "Claude" },
  { provider: "openrouter", model: "anthropic/claude-sonnet-4", label: "Claude" },
];

for (const connection of cases) test(`profile menu identifies ${connection.provider ?? "Pandora"} and groups AI controls`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async route => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    if (name === "getOpenRouterUsage") return route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify({ tier: "Paid", used: 2.5, daily: 0.2, remaining: 7.5, freeRequests: { used: 12, limit: 50, remaining: 38 } })}\n` });
    if (name !== "getAiStatus") return route.continue();
    const status = { connected: true, status: "ok", shared: { used: 2, limit: 60 }, connections: connection.provider ? [{ ...connection, status: "ok", keyHint: "demo", checkedAt: null, lastError: null }] : [] };
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(status)}\n` });
  });
  await page.goto("/tokens#workspace");
  const profile = page.getByRole("button", { name: "Open profile menu", exact: true });
  await profile.click();
  const menu = page.getByRole("menu");
  expect(await menu.getByRole("menuitem", { name: "Edit profile", exact: true }).locator("img").evaluate(img => parseFloat(getComputedStyle(img.parentElement!).borderRadius) >= img.getBoundingClientRect().width / 2)).toBe(true);
  const ai = menu.getByRole("group", { name: "AI service", exact: true });
  await expect(ai.getByText(connection.label, { exact: true })).toBeVisible();
  if (connection.provider) {
    await expect(ai.getByText(connection.model!, { exact: true })).toBeVisible();
    if (connection.provider === "openrouter") {
      await expect(ai.getByText("OpenRouter · Paid tier", { exact: true })).toBeVisible();
      await expect(ai.getByText("38 of 50 free model requests left today", { exact: true })).toBeVisible();
      await expect(ai.getByText("$7.50 key allowance remaining", { exact: true })).toBeVisible();
    } else await expect(ai.getByText(/tier and usage not reported/)).toBeVisible();
    await expect(ai.getByRole("meter")).toHaveCount(0);
    const icon = ai.locator("[data-ai-provider]");
    expect(await icon.evaluate(element => { const style = getComputedStyle(element); return style.backgroundImage + style.maskImage; })).toContain(".svg");
    if (["gemini", "anthropic", "openrouter"].includes(connection.provider)) await expect(icon).toHaveCSS("background-image", /-color/);
    if (connection.provider === "openai") await expect(icon).toHaveCSS("background-color", "rgb(16, 163, 127)");
  } else {
    await expect(ai.getByRole("meter")).toHaveAttribute("aria-valuenow", "58");
    await expect(ai.getByText("58 of 60 uses left today", { exact: true })).toBeVisible();
  }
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
  await menu.screenshot({ path: `test-results/profile-ai-${connection.provider ?? "pandora"}.png` });
  // Clicking the model/allowance text, away from the gear, opens Settings too.
  await ai.getByText(connection.model ?? "58 of 60 uses left today", { exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings).toBeVisible();
  await expect(settings.getByRole("switch", { name: /motion/i })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await profile.click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Reduce motion", exact: true })).toBeChecked();
  await page.getByRole("menuitem", { name: "Learn how AI works on Pandora", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Pandora AI usage", exact: true })).toBeVisible();
});
