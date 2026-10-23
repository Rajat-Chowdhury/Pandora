import { beforeEach, expect, test, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: m.rpc }) }));
import { GET } from "./route";
beforeEach(() => m.rpc.mockReset());
test("public catalogue explicitly allowlists public metadata and omits review/account data", async () => {
  m.rpc.mockResolvedValue({ data: [{ url: "https://example.com/a", title: "Public", tags: ["motion"], description: "Page", site_name: "Example", image: null, user_id: "private", review_note: "private", note: "private" }] });
  const response = await GET();
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ resources: [{ url: "https://example.com/a", title: "Public", tags: ["motion"], description: "Page", siteName: "Example" }] });
});
test("unavailable or not-yet-migrated catalogue leaves the curated fallback available", async () => {
  m.rpc.mockResolvedValue({ error: { message: "schema unavailable" } });
  expect(await (await GET()).json()).toEqual({ resources: [] });
});
