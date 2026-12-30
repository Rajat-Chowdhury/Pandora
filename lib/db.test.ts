import { decodeJwt, exportPKCS8, generateKeyPair, jwtVerify } from "jose";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const m = vi.hoisted(() => ({ readClaims: vi.fn(), fetch: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("./auth", () => ({ readClaims: m.readClaims }));
import { adminDb, createClient } from "./db";

const keys = await generateKeyPair("ES256", { extractable: true });
beforeEach(async () => {
  vi.stubEnv("DATA_API_URL", "https://data.test"); vi.stubEnv("DATA_API_KEY_ID", "key");
  vi.stubEnv("DATA_API_PRIVATE_KEY", Buffer.from(await exportPKCS8(keys.privateKey)).toString("base64"));
  m.readClaims.mockReset(); m.fetch.mockReset().mockImplementation(async () => Response.json([]));
  vi.stubGlobal("fetch", m.fetch);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const sent = () => (m.fetch.mock.lastCall![1].headers as Headers).get("authorization")!.slice(7);

test("queries carry a short-lived signed token for the session's own account", async () => {
  m.readClaims.mockResolvedValue({ data: { claims: { sub: "owner" } }, error: null });
  await (await createClient()).from("items").select("id");
  const { payload } = await jwtVerify(sent(), keys.publicKey, { audience: "pandora" });
  expect(payload).toMatchObject({ role: "authenticated", sub: "owner" });
  expect(payload.exp! - payload.iat!).toBeLessThanOrEqual(120);
});

test("signed-out visitors are anonymous, and a failed session check never becomes an empty library", async () => {
  m.readClaims.mockResolvedValue({ data: null, error: null });
  await (await createClient()).from("items").select("id");
  expect(decodeJwt(sent())).toMatchObject({ role: "anon" });
  expect(decodeJwt(sent())).not.toHaveProperty("sub");
  m.fetch.mockClear();
  m.readClaims.mockResolvedValue({ data: null, error: new Error("offline") });
  expect(await (await createClient()).from("items").select("id")).toMatchObject({ data: null, error: expect.anything() });
  expect(m.fetch).not.toHaveBeenCalled();
});

test("server access exists only when configured", () => {
  expect(adminDb()).toBeDefined();
  vi.stubEnv("DATA_API_PRIVATE_KEY", "");
  expect(adminDb()).toBeUndefined();
});
