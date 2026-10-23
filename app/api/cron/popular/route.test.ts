import { afterEach, beforeEach, expect, test, vi } from "vitest";
vi.mock("@/lib/popular-month", () => import("../../../../lib/popular-month"));
const m = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), getPreview: vi.fn(), createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: m.createClient }));
vi.mock("@/lib/link-preview", () => ({ getPreview: m.getPreview }));
import { GET } from "./route";
const secret = "a-long-random-server-only-cron-secret";
beforeEach(() => {
  vi.stubEnv("CRON_SECRET", secret); vi.stubEnv("SUPABASE_SECRET_KEY", "server-key"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  m.createClient.mockReset().mockReturnValue({ rpc: m.rpc, from: m.from });
  m.rpc.mockReset().mockResolvedValue({ error: null });
  m.from.mockReset().mockReturnValue({ select: () => ({ eq: async () => ({ data: [] }) }) });
  m.getPreview.mockReset();
});
afterEach(() => vi.unstubAllEnvs());
test("cron fails closed for missing configuration and incorrect credentials", async () => {
  expect((await GET(new Request("https://app.test/api/cron/popular"))).status).toBe(401);
  expect(m.createClient).not.toHaveBeenCalled();
  vi.stubEnv("CRON_SECRET", "");
  expect((await GET(new Request("https://app.test/api/cron/popular"))).status).toBe(503);
  expect(m.rpc).not.toHaveBeenCalled();
});
test("empty months safely prepare/publish without fetching private metadata", async () => {
  const response = await GET(new Request("https://app.test/api/cron/popular", { headers: { authorization: `Bearer ${secret}` } }));
  expect(response.status).toBe(200);
  expect(m.rpc.mock.calls.map(call => call[0])).toEqual(["prepare_popular_month", "publish_popular_month"]);
  expect(m.getPreview).not.toHaveBeenCalled();
  expect(await response.json()).toMatchObject({ candidates: 0, enriched: 0 });
});
test("database failure is reported without leaking keys or publishing", async () => {
  m.rpc.mockResolvedValue({ error: { message: "server-key" } });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await GET(new Request("https://app.test/api/cron/popular", { headers: { authorization: `Bearer ${secret}` } }));
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("server-key");
  expect(m.rpc).toHaveBeenCalledTimes(1);
  log.mockRestore();
});

test("candidate enrichment fetches fresh public metadata, never copies users' tags or auto-approves", async () => {
  const patch = vi.fn();
  const update = (row: unknown) => { patch(row); return { eq: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }) }; };
  m.from.mockImplementation((table: string) => table === "popular_monthly"
    ? { select: () => ({ eq: async () => ({ data: [{ url_key: "example.com/a" }] }) }) }
    : { select: () => ({ in: () => ({ eq: () => ({ eq: () => ({ limit: async () => ({ data: [{ url_key: "example.com/a", url: "https://example.com/a" }] }) }) }) }) }), update });
  m.getPreview.mockResolvedValue({ title: "Fresh public title", description: "Public description", image: "http://insecure.test/image", siteName: "Example", keywords: ["private-looking-tag"] });
  const response = await GET(new Request("https://app.test/api/cron/popular", { headers: { authorization: `Bearer ${secret}` } }));
  expect(response.status).toBe(200);
  expect(m.getPreview).toHaveBeenCalledWith(new URL("https://example.com/a"));
  expect(patch).toHaveBeenCalledWith({ title: "Fresh public title", description: "Public description", site_name: "Example", image: null });
  expect(patch.mock.calls[0][0]).not.toHaveProperty("status");
  expect(patch.mock.calls[0][0]).not.toHaveProperty("tags");
});
