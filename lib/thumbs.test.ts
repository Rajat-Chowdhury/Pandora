import { afterEach, beforeEach, expect, test, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { putThumb, removeThumbs } from "./thumbs";

const fetch = vi.fn();
const db = (answer: unknown) => ({ rpc: vi.fn(async () => answer) });
beforeEach(() => {
  vi.stubEnv("STORAGE_ENDPOINT", "https://files.test"); vi.stubEnv("STORAGE_ACCESS_KEY_ID", "id"); vi.stubEnv("STORAGE_SECRET_ACCESS_KEY", "secret");
  fetch.mockReset().mockImplementation(async () => new Response(null, { status: 200 })); vi.stubGlobal("fetch", fetch);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test("a refused record never uploads, and a failed upload is forgotten", async () => {
  const user = db({ data: ["u/i.webp"] });
  await expect(putThumb(user as never, db({ error: { message: "Thumbnail limit" } }) as never, "u/i.webp", Buffer.from("x"))).rejects.toMatchObject({ message: "Thumbnail limit" });
  expect(fetch).not.toHaveBeenCalled();
  await putThumb(user as never, db({ error: null }) as never, "u/i.webp", Buffer.from("x"));
  const [url, init] = fetch.mock.calls[0];
  expect([init.method, url, init.headers.get("content-type")]).toEqual(["PUT", "https://files.test/thumbs/u/i.webp", "image/webp"]);
  expect(init.body).toBeInstanceOf(Uint8Array); // a stream is refused by the storage
  expect(user.rpc).not.toHaveBeenCalled();
  fetch.mockImplementation(async () => new Response(null, { status: 403 }));
  await expect(putThumb(user as never, db({ error: null }) as never, "u/i.webp", Buffer.from("x"))).rejects.toThrow("Storage 403");
  expect(user.rpc).toHaveBeenCalledWith("remove_thumbs", { p_paths: ["u/i.webp"] });
});

test("only files the database confirms as the caller's own are deleted", async () => {
  await removeThumbs(db({ data: ["me/a.webp"] }) as never, ["me/a.webp", "someone/b.webp"]);
  expect(fetch.mock.calls.map(([url, init]) => [init.method, url])).toEqual([["DELETE", "https://files.test/thumbs/me/a.webp"]]);
  fetch.mockClear(); vi.spyOn(console, "warn").mockImplementation(() => {});
  await removeThumbs(db({ error: { code: "x" } }) as never, ["me/a.webp"]);
  expect(fetch).not.toHaveBeenCalled();
});
