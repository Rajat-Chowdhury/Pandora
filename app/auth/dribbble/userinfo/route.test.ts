import { afterEach, expect, test, vi } from "vitest";
import { GET } from "./route";

afterEach(() => vi.unstubAllGlobals());
const request = (token?: string) => new Request("https://pandora.test/auth/dribbble/userinfo", {
  headers: token ? { Authorization: token } : {},
});

test("requires a bearer token and never forwards cookies or user-controlled URLs", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  for (const token of [undefined, "Basic secret", "Bearer bad token"]) expect((await GET(request(token))).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});

test("uses the verified stable Dribbble ID and only returns the public identity fields", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ id: 123, name: "Designer", login: "designer", avatar_url: "https://cdn.dribbble.com/avatar.png", email: "private@example.test", access_token: "never-return" }));
  vi.stubGlobal("fetch", fetch);
  const response = await GET(request("Bearer test-token"));
  expect(await response.json()).toEqual({ sub: "123", name: "Designer", preferred_username: "designer", picture: "https://cdn.dribbble.com/avatar.png" });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(fetch).toHaveBeenCalledWith("https://api.dribbble.com/v2/user", expect.objectContaining({
    headers: { Authorization: "Bearer test-token", Accept: "application/json" }, redirect: "error", cache: "no-store", signal: expect.any(AbortSignal),
  }));
});

test("invalid, expired, malformed and unavailable identities never produce a subject", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  for (const response of [new Response(null, { status: 401 }), new Response(null, { status: 503 }), Response.json({ name: "No ID" }), Response.json({ id: -1 }), Response.json({ id: 1, updated_at: "untrusted" }, { headers: { "content-length": "999999" } })]) {
    fetch.mockResolvedValueOnce(response);
    expect((await GET(request("Bearer test-token"))).ok).toBe(false);
  }
  fetch.mockRejectedValueOnce(new Error("secret upstream details"));
  const failed = await GET(request("Bearer test-token"));
  expect(failed.status).toBe(502);
  expect(await failed.text()).not.toContain("secret upstream details");
});

test("caps streamed profiles and rejects invalid JSON and unsafe numeric IDs", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  for (const body of [" ".repeat(64_001), "not JSON", JSON.stringify({ id: Number.MAX_SAFE_INTEGER + 1 })]) {
    fetch.mockResolvedValueOnce(new Response(body));
    expect((await GET(request("Bearer test-token"))).status).toBe(502);
  }
});
