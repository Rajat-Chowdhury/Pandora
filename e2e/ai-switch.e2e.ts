import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("a failed selected AI prompts a manual choice without switching to a healthy alternative", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let selected = "gemini";
  const choices: string[] = [];
  await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async route => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    let result: unknown;
    if (name === "getAiStatus") result = { connected: true, status: selected === "gemini" ? "error" : "ok", selected, shared: { used: 0, limit: 60 }, connections: [
      { provider: "gemini", model: "gemini-x", status: "error", lastError: "Quota reached" },
      { provider: "openrouter", model: "free-model", status: "ok", lastError: null },
    ] };
    else if (name === "selectAi") { selected = JSON.parse(route.request().postData() || "[]")[0]; choices.push(selected); result = { ok: true }; }
    else return route.continue();
    await route.fulfill({ contentType: "text/x-component", body: '0:{"a":"$@1","f":"","b":"development"}\n1:' + JSON.stringify(result) + '\n' });
  });
  await page.goto("/tokens#workspace");
  await expect(page.getByText("Your selected AI is unavailable.", { exact: true })).toBeVisible();
  expect(choices).toEqual([]);
  await page.getByRole("button", { name: "Choose AI", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings.locator("details")).toHaveAttribute("open");
  await expect(settings.getByRole("radio", { name: "Gemini", exact: true })).toBeChecked();
  await settings.getByRole("radio", { name: "OpenRouter", exact: true }).check();
  await expect(settings.getByRole("radio", { name: "OpenRouter", exact: true })).toBeChecked();
  await expect.poll(() => choices).toEqual(["openrouter"]);
  await expect(page.getByText("Your selected AI is unavailable.", { exact: true })).not.toBeVisible();
  await page.unrouteAll({ behavior: "wait" });
});
