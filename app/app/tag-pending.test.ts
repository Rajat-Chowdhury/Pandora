import { beforeEach, expect, test, vi } from "vitest";

const m = vi.hoisted(() => ({ runJson: vi.fn(), setItemTags: vi.fn(), updates: [] as unknown[], items: [] as unknown[] }));
// Every query chain resolves to the table's canned rows; updates are recorded.
const chain = (table: string): unknown => new Proxy({}, {
  get: (_, prop) => prop === "then"
    ? (resolve: (v: unknown) => void) => resolve({ data: table === "items" ? m.items : [] })
    : prop === "update" ? (row: unknown) => { m.updates.push(row); return chain(table); } : () => chain(table),
});
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getClaims: async () => ({ data: { claims: { sub: "user-1" } } }) }, from: chain }) }));
vi.mock("@/lib/ai", () => ({ runJson: m.runJson, runAi: vi.fn(), listModels: vi.fn(), sharedAiEnabled: () => true, PROVIDERS: [], AI_MESSAGES: {}, SHARED_DAILY_CALLS: 60, AiError: class {} }));
vi.mock("@/lib/link-preview", () => ({ aiScreenshot: async () => null, getPreview: vi.fn() }));
vi.mock("@/lib/secret-box", () => ({ open: vi.fn(), seal: vi.fn() }));
vi.mock("./actions", () => ({ saveItem: vi.fn(), setItemTags: m.setItemTags }));
vi.mock("@/lib/ai-search", () => ({ parseSearch: vi.fn(), SEARCH_SYSTEM: "", searchPrompt: vi.fn() }));
vi.mock("@/lib/ai-tags", () => ({ ADD_CHUNK: 10, MAX_ADD: 10, checkApproved: vi.fn(), pickBatch: vi.fn(), TAG_SYSTEM: "", tagBatchPrompt: () => "" }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => true }));
vi.mock("@/lib/ai-order", () => ({ validAiOrder: vi.fn() }));
vi.mock("@/lib/url", () => ({ normalizeUrl: vi.fn(), parseUrl: vi.fn(), repeatedImages: vi.fn() }));
import { tagPending } from "./ai-actions";

const link = (id: string, tagged = false) => ({ id, url: `https://${id}.test`, title: id, description: "", site_name: null, thumb_path: null, note: null, item_tags: tagged ? [{ tag_id: "t" }] : [] });
beforeEach(() => { m.updates.length = 0; m.setItemTags.mockResolvedValue({ ok: true }); });

test("tags waiting links with any AI, keeps hand-tagged ones, then backs off after a failure", async () => {
  // No own AI key needed: the shared Pandora AI answers (the old one-key lookup stopped here forever).
  m.items = [link("a"), link("b", true)];
  m.runJson.mockResolvedValueOnce({ ok: true, value: [["layout/grid"]], model: "pandora-ai" });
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
