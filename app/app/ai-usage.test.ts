vi.mock("@/lib/ascii",()=>import("../../lib/ascii"));
vi.mock("@/lib/local-search",()=>import("../../lib/local-search"));
vi.mock("@/lib/workspace-operation",()=>({withWorkspaceOperation:async (_db:unknown,_kind:unknown,_id:unknown,work:()=>Promise<unknown>)=>work(),checkOperation:()=>{},currentOperation:()=>undefined}));
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const m = vi.hoisted(() => ({ claims: vi.fn(), from: vi.fn(), select: vi.fn(), eq: vi.fn(), single: vi.fn(), allowed: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/thumb-src", () => ({}));
vi.mock("@/lib/thumbs", () => ({ removeThumbs: vi.fn() }));
vi.mock("@/lib/db", () => ({ createClient: async () => ({ auth: { getClaims: m.claims }, from: m.from }) }));
vi.mock("@/lib/secret-box", () => ({ open: (value: string) => value, seal: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ sharedRateLimit: m.allowed, saveCapacity: async () => null, LIMIT_MESSAGE: "Try again shortly" }));
vi.mock("@/lib/ai", () => ({ AI_MESSAGES: {}, AiError: class {}, listModels: vi.fn(), PROVIDERS: ["gemini", "openai"], runAi: vi.fn(), runJson: vi.fn(), SHARED_DAILY_CALLS: 60, sharedAiEnabled: vi.fn() }));
vi.mock("@/lib/ai-search", () => ({ parseSearch: vi.fn(), SEARCH_SYSTEM: "", searchPrompt: vi.fn() }));
vi.mock("@/lib/ai-tags", () => ({ ADD_CHUNK: 10, MAX_ADD: 10, pickBatch: vi.fn(), TAG_SYSTEM: "", tagBatchPrompt: vi.fn() }));
vi.mock("@/lib/link-preview", () => ({ aiScreenshot: vi.fn(), getPreview: vi.fn() }));
vi.mock("@/lib/ai-order", () => ({ validAiOrder: vi.fn() }));
vi.mock("@/lib/openrouter-usage", () => import("../../lib/openrouter-usage"));
vi.mock("@/lib/url", () => ({ normalizeUrl: vi.fn(), parseUrl: vi.fn(), repeatedImages: vi.fn() }));
vi.mock("./actions", () => ({ saveItem: vi.fn(), setItemTags: vi.fn() }));
import { getOpenRouterUsage, selectAi } from "./ai-actions";

beforeEach(() => {
  vi.clearAllMocks();
  m.allowed.mockReturnValue(true);
  m.claims.mockResolvedValue({ data: { claims: { sub: "owner" } } });
  const query = { select: m.select, eq: m.eq, maybeSingle: m.single };
  m.from.mockReturnValue(query); m.select.mockReturnValue(query); m.eq.mockReturnValue(query);
  m.single.mockResolvedValue({ data: { key_ciphertext: "test-secret" } });
});
afterEach(() => vi.unstubAllGlobals());

test("only reads the current user's OpenRouter key and returns allowed usage fields", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { is_free_tier: false, usage: 2.5, key: "test-secret" } })));
  vi.stubGlobal("fetch", fetch);
  const result = await getOpenRouterUsage();
  expect(m.eq).toHaveBeenCalledWith("user_id", "owner");
  expect(m.eq).toHaveBeenCalledWith("provider", "openrouter");
  expect(fetch).toHaveBeenCalledWith("https://openrouter.ai/api/v1/key", expect.objectContaining({ headers: { authorization: "Bearer test-secret" }, cache: "no-store", redirect: "error", signal: expect.any(AbortSignal) }));
  expect(result).toMatchObject({ tier: "Paid", used: 2.5 });
  expect(JSON.stringify(result)).not.toContain("test-secret");
});

test("signed-out and rate-limited reads never fetch a key or contact the provider", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  m.claims.mockResolvedValueOnce({ data: null });
  expect(await getOpenRouterUsage()).toBeNull();
  m.allowed.mockReturnValueOnce(false);
  expect(await getOpenRouterUsage()).toBeNull();
  expect(m.from).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
});

test("missing keys, provider rejection and network failures return unavailable", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response("", { status: 401 })).mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", fetch);
  m.single.mockResolvedValueOnce({ data: null });
  expect(await getOpenRouterUsage()).toBeNull(); expect(fetch).not.toHaveBeenCalled();
  expect(await getOpenRouterUsage()).toBeNull();
  expect(await getOpenRouterUsage()).toBeNull();
});

test("AI selection is one atomic owner-scoped write and returns no keys", async () => {
  const rows = [{ user_id: "owner", provider: "gemini", position: 0, key_ciphertext: "secret-g" }, { user_id: "owner", provider: "openai", position: 1, key_ciphertext: "secret-o" }];
  const order = vi.fn().mockResolvedValue({ data: rows });
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const query = { select: m.select, eq: m.eq, order, upsert };
  m.from.mockReturnValue(query); m.select.mockReturnValue(query); m.eq.mockReturnValue(query);
  expect(await selectAi("openai")).toEqual({ ok: true });
  expect(m.eq).toHaveBeenCalledWith("user_id", "owner");
  expect(upsert).toHaveBeenCalledTimes(1);
  expect(upsert.mock.calls[0][0].map((c: {provider: string;position: number}) => [c.provider, c.position])).toEqual([["gemini", 1], ["openai", 0]]);
  upsert.mockClear();
  expect(await selectAi("pandora")).toEqual({ ok: true });
  expect(upsert.mock.calls[0][0].every((c: {position: number}) => c.position > 0)).toBe(true);
  upsert.mockClear();
  expect(await selectAi("anthropic")).toHaveProperty("error");
  expect(upsert).not.toHaveBeenCalled();
  upsert.mockResolvedValue({ error: { message: "write failed" } });
  expect(await selectAi("gemini")).toHaveProperty("error");
  m.claims.mockResolvedValue({ data: null });
  upsert.mockClear();
  expect(await selectAi("gemini")).toHaveProperty("error");
  expect(upsert).not.toHaveBeenCalled();
});
