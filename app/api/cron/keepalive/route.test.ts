import { afterEach, beforeEach, expect, test, vi } from "vitest";
const m = vi.hoisted(() => ({ createClient: vi.fn(), limit: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: m.createClient }));
import { GET } from "./route";
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
  m.limit.mockReset().mockResolvedValue({ error: null });
  m.createClient.mockReset().mockReturnValue({ from: () => ({ select: () => ({ limit: m.limit }) }) });
});
afterEach(() => vi.unstubAllEnvs());
test("keep-alive makes one anonymous read with the publishable key", async () => {
  expect((await GET()).status).toBe(200);
  expect(m.createClient.mock.calls[0][1]).toBe("publishable");
  expect(m.limit).toHaveBeenCalledOnce();
});
test("keep-alive reports missing configuration and database errors", async () => {
  m.limit.mockResolvedValue({ error: { message: "paused" } });
  expect((await GET()).status).toBe(502);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  expect((await GET()).status).toBe(503);
});
