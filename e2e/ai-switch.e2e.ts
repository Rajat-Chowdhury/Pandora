import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Mocks the AI server actions (no keys, paid calls or database writes) and records what "Switch now" asked for. */
async function mockConnections(page: Page, connections: { provider: string; model: string; status: "ok" | "error" }[]) {
  const moves: unknown[] = [];
  await page.route("**/tokens", async (route) => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    let result: unknown;
    if (name === "getAiStatus") result = { connected: true, status: "ok", connections: connections.map((c) => ({ ...c, keyHint: "demo", lastError: null, checkedAt: null })) };
    else if (name === "moveAiUp") { moves.push(JSON.parse(route.request().postData() || "[]")); result = { ok: true }; }
    else return route.continue();
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  await page.goto("/tokens#workspace");
  await page.getByRole("radio", { name: "Popular" }).click(); // a view with the dock, where the notice lives
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("pandora:ai-switch", { detail: { from: "gemini", to: "openrouter", reason: "quota" } })));
  return { notice: page.getByRole("status", { name: "AI provider switched" }), moves };
}

test("one other model: the notice asks, and Switch now makes it first", async ({ page }) => {
  const { notice, moves } = await mockConnections(page, [
    { provider: "gemini", model: "gemini-x", status: "error" },
    { provider: "openrouter", model: "free-model", status: "ok" },
  ]);
  await expect(notice).toContainText("Gemini is out of credits or rate-limited. Switch to OpenRouter?");
  await expect(notice.getByRole("combobox")).toHaveCount(0);
  await notice.getByRole("button", { name: "Switch now" }).click();
  await expect(notice).toHaveCount(0);
  expect(moves).toEqual([["openrouter", true]]);
});

test("several other models: pick one from the list, then switch", async ({ page }) => {
  const { notice, moves } = await mockConnections(page, [
    { provider: "gemini", model: "gemini-x", status: "error" },
    { provider: "openrouter", model: "free-model", status: "ok" },
    { provider: "groq", model: "llama-x", status: "ok" },
  ]);
  await expect(notice).toContainText("Switch to another model?");
  const choice = notice.getByRole("combobox", { name: "Model to switch to" });
  await expect(choice).toHaveText("OpenRouter · free-model"); // the one that just answered
  await choice.click();
  await page.getByRole("option", { name: "Groq · llama-x" }).click();
  await notice.getByRole("button", { name: "Switch now" }).click();
  await expect(notice).toHaveCount(0);
  expect(moves).toEqual([["groq", true]]);
});
