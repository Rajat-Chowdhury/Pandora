import { afterEach, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { AI_MESSAGES, classify, complete, listModels } = await import("./ai");

afterEach(() => vi.unstubAllGlobals());
const respond = (status: number, body: unknown = {}) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

test("provider HTTP errors map to what the user should do", () => {
  expect([401, 403].map(classify)).toEqual(["auth", "auth"]);
  expect([402, 429].map(classify)).toEqual(["quota", "quota"]);
  expect([400, 404].map(classify)).toEqual(["model", "model"]);
  expect([500, 503, undefined].map(classify)).toEqual(["unavailable", "unavailable", "unavailable"]);
});

test("a rejected key surfaces as an auth failure with a Settings hint", async () => {
  vi.stubGlobal("fetch", respond(401));
  await expect(listModels("openai", "sk-bad")).rejects.toMatchObject({ reason: "auth", message: AI_MESSAGES.auth });
  vi.stubGlobal("fetch", respond(400)); // Gemini's API_KEY_INVALID
  await expect(listModels("gemini", "AIza-bad")).rejects.toMatchObject({ reason: "auth" });
});

test("network failures and timeouts become 'unavailable', never a crash", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
  await expect(complete("gemini", "k", "gemini-x", "sys", "hi")).rejects.toMatchObject({ reason: "unavailable" });
});

test("OpenRouter lists free models first so the default costs nothing", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response("{}", { status: 200 })) // GET /key validates
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ data: [{ id: "paid/model", pricing: { prompt: "0.000001" } }, { id: "meta/llama:free", pricing: { prompt: "0" } }] }), { status: 200 }),
    );
  vi.stubGlobal("fetch", fetch);
  expect(await listModels("openrouter", "sk-or")).toEqual(["meta/llama:free", "paid/model"]);
  expect(fetch.mock.calls[0][1].headers.authorization).toBe("Bearer sk-or");
});

test("OpenAI and Gemini completions read their own response shapes", async () => {
  vi.stubGlobal("fetch", respond(200, { choices: [{ message: { content: "OK" } }] }));
  expect(await complete("openai", "k", "gpt-x", "sys", "hi")).toBe("OK");
  vi.stubGlobal("fetch", respond(200, { candidates: [{ content: { parts: [{ text: "O" }, { text: "K" }] } }] }));
  expect(await complete("gemini", "k", "gemini-x", "sys", "hi")).toBe("OK");
});
