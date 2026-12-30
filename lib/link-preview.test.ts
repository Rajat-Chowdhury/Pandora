import { afterEach, expect, test, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));
const { putThumb } = vi.hoisted(() => ({ putThumb: vi.fn() }));
vi.mock("./db", () => ({ adminDb: () => ({}) }));
vi.mock("./thumbs", () => ({ putThumb }));
vi.mock("./safe-fetch", () => ({ safeFetch: vi.fn() }));
const { safeFetch } = await import("./safe-fetch");
const { storeThumbnail } = await import("./link-preview");
const { thumbnailPalette } = await import("./ascii");
afterEach(() => vi.clearAllMocks());

test("capture stores content colours with the original image path, using the bounded safe fetch", async () => {
  const rgb = Buffer.alloc(64 * 40 * 3);
  for (let i = 0; i < 64 * 40; i++) rgb.set(i < 64 * 32 ? [20, 80, 240] : [255, 255, 255], i * 3);
  const body = await sharp(rgb, { raw: { width: 64, height: 40, channels: 3 } }).png().toBuffer();
  vi.mocked(safeFetch).mockResolvedValue({ body, contentType: "image/png", url: new URL("https://example.com/image.png") } as never);
  const q={eq:()=>q,maybeSingle:async()=>({data:{id:"item"}})};
  const client={from:()=>({select:()=>q})};
  const { path, colors } = (await storeThumbnail(client as never, "user", "item", "https://example.com/image.png"))!;
  expect(colors).toHaveLength(2);
  expect(path).toMatch(/^user\/item-[0-9a-f]{6}-[0-9a-f]{6}\.webp$/);
  const palette = thumbnailPalette(path)!;
  expect(parseInt(palette.background.slice(5, 7), 16)).toBeGreaterThan(220);
  expect(parseInt(palette.foreground.slice(1, 3), 16)).toBeGreaterThan(240);
  expect(putThumb.mock.calls[0][2]).toBe(path);
  expect(vi.mocked(safeFetch).mock.calls[0][1]).toMatchObject({ maxBytes: 8_000_000, timeoutMs: 8000 });
});

test("an unusable capture leaves the saved node with its immediate neutral ASCII", async () => {
  vi.mocked(safeFetch).mockResolvedValue({ body: Buffer.from("not an image"), contentType: "text/html" } as never);
  const q = { eq: () => q, maybeSingle: async () => ({ data: { id: "i" } }) };
  expect(await storeThumbnail({ from: () => ({ select: () => q }) } as never, "u", "i", "https://example.com/image")).toBeNull();
  expect(putThumb).not.toHaveBeenCalled();
});
