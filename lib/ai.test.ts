import { afterEach, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./secret-box", () => ({ open: (sealed: string) => sealed })); // keys in these tests are plain
const { AI_MESSAGES, classify, complete, listModels, redact, runAi } = await import("./ai");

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

test("Groq lists chat models only, a vision model first, and completes on its OpenAI-compatible API", async () => {
  const models = { data: [{ id: "openai/gpt-oss-120b" }, { id: "whisper-large-v3" }, { id: "meta-llama/llama-guard-4-12b" }, { id: "meta-llama/llama-4-scout-17b-16e-instruct" }, { id: "old", active: false }] };
  vi.stubGlobal("fetch", respond(200, models));
  expect(await listModels("groq", "gsk_x")).toEqual(["meta-llama/llama-4-scout-17b-16e-instruct", "openai/gpt-oss-120b"]);
  const fetch = respond(200, { choices: [{ message: { content: "OK" } }] });
  vi.stubGlobal("fetch", fetch);
  expect(await complete("groq", "gsk_x", "openai/gpt-oss-120b", "sys", "hi")).toBe("OK");
  expect(fetch.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/chat/completions");
});

test("provider errors are logged without anything that could be a key", () => {
  expect(redact('{"error": "Incorrect API key provided: sk-proj-abcdefghijklmnopqrstuvwxyz123"}')).toBe('{"error": "Incorrect API key provided: [redacted]"}');
  expect(redact("You exceeded your current quota")).toBe("You exceeded your current quota");
});

test("when one provider is out of quota the next answers, and a fresh failure waits at the back", async () => {
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
  const rows = [
    { user_id: "u", provider: "gemini", model: "gemini-x", key_ciphertext: "g", status: "ok", position: 0, checked_at: minutesAgo(60) },
    { user_id: "u", provider: "groq", model: "llama", key_ciphertext: "q", status: "error", position: 1, checked_at: minutesAgo(1) },
    { user_id: "u", provider: "openai", model: "gpt-x", key_ciphertext: "o", status: "ok", position: 2, checked_at: minutesAgo(60) },
  ];
  const marks: string[] = [];
  const chain = { order: () => chain, eq: () => chain, then: (done: (r: { data: typeof rows }) => void) => done({ data: rows }) };
  const supabase = { from: () => ({ select: () => chain, update: (f: { status: string }) => ({ eq: () => ({ eq: (_: string, p: string) => (marks.push(`${p}:${f.status}`), Promise.resolve({})) }) }) }) };
  const hosts: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    hosts.push(new URL(url).host);
    return url.includes("googleapis")
      ? new Response("{}", { status: 429 })
      : new Response(JSON.stringify({ choices: [{ message: { content: "OK" } }] }), { status: 200 });
  }));
  const res = await runAi(supabase as never, "sys", "hi");
  expect(res).toMatchObject({ ok: true, text: "OK", model: "gpt-x", switched: { from: "gemini", to: "openai", reason: "quota" } });
  expect(hosts).toEqual(["generativelanguage.googleapis.com", "api.openai.com"]); // Groq failed a minute ago: not tried while OpenAI works
  expect(marks).toEqual(["gemini:error", "openai:ok"]);
});

test("Pandora AI counts a use only when it answers, and never twice for a JSON repair", async () => {
  vi.stubEnv("OMNIROUTE_URL", "https://ai.test/v1");
  vi.stubEnv("OMNIROUTE_KEY", "k");
  const empty = { order: () => empty, eq: () => empty, then: (done: (r: { data: [] }) => void) => done({ data: [] }) }; // no own keys
  let used = 59;
  const counted: string[] = [];
  const supabase = { from: () => ({ select: () => empty }), rpc: async (name: string) => (name === "shared_ai_used" ? { data: used } : (counted.push(name), used++, { data: true })) };
  let reply: Response | null = new Response("{}", { status: 503 });
  vi.stubGlobal("fetch", vi.fn(async () => reply ?? new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":1}' } }] }), { status: 200 })));

  // Busy gateway: no use spent.
  expect(await runAi(supabase as never, "sys", "hi")).toMatchObject({ ok: false, reason: "unavailable" });
  expect(counted).toEqual([]);
  // Answer: one use. A repair turn on top costs nothing.
  reply = null;
  expect(await runAi(supabase as never, "sys", "hi")).toMatchObject({ ok: true, model: "pandora-ai" });
  expect(await runAi(supabase as never, "sys", "hi", { repair: true })).toMatchObject({ ok: true });
  expect(counted).toEqual(["take_shared_ai"]);
  // Allowance used up: refused before calling the gateway.
  expect(await runAi(supabase as never, "sys", "hi")).toMatchObject({ ok: false, reason: "quota" });
  vi.unstubAllEnvs();
});
