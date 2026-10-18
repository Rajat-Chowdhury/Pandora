import { beforeEach, expect, test, vi } from "vitest";
import sharp from "sharp";

const { getClaims, safeFetch, rateLimit } = vi.hoisted(() => ({ getClaims: vi.fn(), safeFetch: vi.fn(), rateLimit: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getClaims } }) }));
vi.mock("@/lib/safe-fetch", () => ({ safeFetch }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit }));
vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));
vi.mock("@/lib/ascii", () => import("../../../lib/ascii"));
import { GET } from "./route";

const user = "11111111-1111-4111-8111-111111111111";
const path = `${user}/22222222-2222-4222-8222-222222222222.webp`;
const request = (p = path) => new Request(`http://localhost/api/thumbnail-ascii?path=${encodeURIComponent(p)}`);
beforeEach(() => {
  vi.resetAllMocks();
  getClaims.mockResolvedValue({ data: { claims: { sub: user } } });
  rateLimit.mockReturnValue(true);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
});
test("only a signed-in owner's stored thumbnail may be sampled", async () => {
  expect((await GET(request("https://localhost/private"))).status).toBe(400);
  expect((await GET(request("../private.webp"))).status).toBe(400);
  getClaims.mockResolvedValueOnce({ data: null });
  expect((await GET(request())).status).toBe(401);
  expect((await GET(request(path.replace(user, "33333333-3333-4333-8333-333333333333")))).status).toBe(403);
  rateLimit.mockReturnValueOnce(false);
  expect((await GET(request())).status).toBe(429);
  expect(safeFetch).not.toHaveBeenCalled();
});
test("samples the fixed storage origin and returns a small cached ASCII image", async () => {
  const body = await sharp({ create: { width: 40, height: 25, channels: 3, background: { r: 20, g: 80, b: 240 } } }).webp().toBuffer();
  safeFetch.mockResolvedValue({ body });
  const response = await GET(request());
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(response.headers.get("cache-control")).toContain("private");
  expect(safeFetch.mock.calls[0][0]).toBe(`https://example.supabase.co/storage/v1/object/public/thumbs/${path}`);
  const result = Buffer.from(await response.arrayBuffer());
  const meta = await sharp(result).metadata();
  expect([meta.width, meta.height]).toEqual([360, 228]);
  expect(result.length).toBeLessThan(20_000);
});
test("unavailable or invalid images leave the neutral fallback usable", async () => {
  safeFetch.mockRejectedValueOnce(new Error("Timeout"));
  expect((await GET(request())).status).toBe(404);
  safeFetch.mockResolvedValueOnce({ body: Buffer.from("not an image") });
  expect((await GET(request())).status).toBe(404);
});
