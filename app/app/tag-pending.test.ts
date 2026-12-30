vi.mock("@/lib/ascii",()=>import("../../lib/ascii"));
vi.mock("@/lib/local-search",()=>import("../../lib/local-search"));
vi.mock("@/lib/workspace-operation",()=>({withWorkspaceOperation:async (_db:unknown,_kind:unknown,_id:unknown,work:()=>Promise<unknown>)=>work(),checkOperation:()=>{},currentOperation:()=>undefined}));
import { beforeEach, expect, test, vi } from "vitest";
vi.mock("@/lib/openrouter-usage", () => import("../../lib/openrouter-usage"));

const m = vi.hoisted(() => ({ runJson: vi.fn(), setItemTags: vi.fn(), saveItem: vi.fn(), updates: [] as unknown[], items: [] as unknown[], itemTags: [] as unknown[] }));
// Every query chain resolves to the table's canned rows; updates are recorded.
const rows = (table: string) => (table === "items" ? m.items : table === "item_tags" ? m.itemTags : []) as unknown[];
const chain = (table: string, single = false): unknown => new Proxy({}, {
  get: (_, prop) => prop === "then"
    ? (resolve: (v: unknown) => void) => resolve({ data: single ? rows(table)[0] ?? null : rows(table) })
    : prop === "update" ? (row: unknown) => { m.updates.push(row); return chain(table); }
    : prop === "maybeSingle" ? () => chain(table, true) : () => chain(table, single),
});
vi.mock("@/lib/thumb-src", () => ({}));
vi.mock("@/lib/thumbs", () => ({ removeThumbs: vi.fn() }));
vi.mock("@/lib/db", () => ({ createClient: async () => ({ auth: { getClaims: async () => ({ data: { claims: { sub: "user-1" } } }) }, from: chain }) }));
vi.mock("@/lib/ai", () => ({ runJson: m.runJson, runAi: vi.fn(), listModels: vi.fn(), sharedAiEnabled: () => true, PROVIDERS: [], AI_MESSAGES: {}, SHARED_DAILY_CALLS: 60, AiError: class {} }));
vi.mock("@/lib/link-preview", () => ({ aiScreenshot: async () => null, getPreview: async () => ({ title: "T", description: "", siteName: "S", text: "", image: null, favicon: null }) }));
vi.mock("@/lib/secret-box", () => ({ open: vi.fn(), seal: vi.fn() }));
vi.mock("./actions", () => ({ saveItem: m.saveItem, setItemTags: m.setItemTags }));
vi.mock("@/lib/ai-search", () => ({ parseSearch: vi.fn(), SEARCH_SYSTEM: "", searchPrompt: vi.fn() }));
vi.mock("@/lib/ai-tags", () => ({ ADD_CHUNK: 10, MAX_ADD: 10, pickBatch: vi.fn(), TAG_SYSTEM: "", tagBatchPrompt: () => "" }));
vi.mock("@/lib/rate-limit", () => ({ sharedRateLimit: async () => true, saveCapacity: async () => null, LIMIT_MESSAGE: "Try again shortly" }));
vi.mock("@/lib/ai-order", () => ({ validAiOrder: vi.fn() }));
vi.mock("@/lib/url", () => ({ normalizeUrl: (u: URL) => u.href, parseUrl: (s: string) => new URL(s), repeatedImages: () => new Set() }));
import { addWithAi, retagWithAi, tagPending } from "./ai-actions";

const link = (id: string, tagged = false) => ({ id, url: `https://${id}.test`, title: id, description: "", site_name: null, thumb_path: null, note: null, item_tags: tagged ? [{ tag_id: "t" }] : [] });
beforeEach(() => { m.updates.length = 0; m.setItemTags.mockResolvedValue({ ok: true }); });

test("tags waiting links with any AI, keeps hand-tagged ones, then backs off after a failure", async () => {
  // No own AI key needed: the shared Pandora AI answers (the old one-key lookup stopped here forever).
  m.items = [link("a"), link("b", true)];
  m.runJson.mockResolvedValueOnce({ ok: true, value: { tags: [["layout/grid"]], visuals: [""] }, model: "pandora-ai" });
  expect(await tagPending()).toMatchObject({ tagged: 1 });
  expect(m.setItemTags).toHaveBeenCalledTimes(1); // "b" keeps the tags you gave it
  expect(m.setItemTags).toHaveBeenCalledWith("a", ["layout/grid"]);
  expect(m.updates).toContainEqual({ needs_tag: false });

  // AI down: nothing is cleared, and the next try within 5 minutes doesn't call the AI at all.
  m.items = [link("c")];
  m.updates.length = 0;
  m.runJson.mockResolvedValueOnce({ ok: false, reason: "unavailable", message: "busy" });
  expect(await tagPending()).toEqual({ tagged: 0, remaining: true });
  expect(m.updates).toEqual([]);
  m.runJson.mockClear();
  expect(await tagPending()).toEqual({ tagged: 0, remaining: true });
  expect(m.runJson).not.toHaveBeenCalled();
});

test("Retag with AI replaces one card's tags and returns the new ones; a failed AI leaves them alone", async () => {
  m.items = [link("d", true)];
  m.updates.length = 0;
  m.itemTags = [{ position: 0, tags: { path: "style/dark-mode" } }, { position: 1, tags: { path: "pages/landing" } }];
  m.runJson.mockResolvedValueOnce({ ok: true, value: { tags: [["style/dark-mode", "pages/landing"]], visuals: ["Dark landing hero"] }, model: "pandora-ai" });
  expect(await retagWithAi("d")).toMatchObject({ tags: ["style/dark-mode", "pages/landing"] });
  expect(m.setItemTags).toHaveBeenLastCalledWith("d", ["style/dark-mode", "pages/landing"]);
  expect(m.updates).toContainEqual({ visual: "Dark landing hero" }); // retag also fills the look (D-415)
  expect(m.updates).toContainEqual({ needs_tag: false });

  m.setItemTags.mockClear();
  m.runJson.mockResolvedValueOnce({ ok: false, reason: "quota", message: "You've used today's free Pandora AI." });
  expect(await retagWithAi("d")).toEqual({ error: "You've used today's free Pandora AI." });
  expect(m.setItemTags).not.toHaveBeenCalled();
});

test("links the AI couldn't tag are flagged for the catch-up; tagged ones aren't", async () => {
  m.items = []; // no duplicates
  m.saveItem.mockImplementation(async () => ({ id: "new" }));
  m.runJson.mockResolvedValueOnce({ ok: true, value: { tags: [["layout/grid"], []], visuals: ["Blue mesh hero", ""] }, model: "pandora-ai" });
  await addWithAi(["https://one.test", "https://two.test"]);
  expect(m.saveItem.mock.calls.map(([i]) => i.needsTag)).toEqual([false, true]); // the AI found nothing for two.test
  expect(m.saveItem.mock.calls.map(([i]) => i.visual)).toEqual(["Blue mesh hero", ""]);

  m.saveItem.mockClear();
  m.runJson.mockResolvedValueOnce({ ok: false, reason: "unavailable", message: "busy" });
  expect(await addWithAi(["https://three.test", "https://four.test"], { orphanIfAiDown: true })).toMatchObject({ aiDown: "busy" });
  expect(m.saveItem.mock.calls.map(([i]) => i.needsTag)).toEqual([true, true]); // AI down: saved untagged, tagged later
});
