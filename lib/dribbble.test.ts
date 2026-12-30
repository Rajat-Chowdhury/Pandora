import { afterEach, expect, test, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { dribbbleProfile } from "./dribbble";

afterEach(() => vi.unstubAllGlobals());

test("uses the stable Dribbble ID, a fixed host and only the public identity fields", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ id: 123, name: "Designer", login: "designer", avatar_url: "https://cdn.dribbble.com/avatar.png", email: "private@example.test", access_token: "never-return" }));
  vi.stubGlobal("fetch", fetch);
  expect(await dribbbleProfile("test-token")).toEqual({ id: "123", name: "Designer", username: "designer", image: "https://cdn.dribbble.com/avatar.png" });
  expect(fetch).toHaveBeenCalledWith("https://api.dribbble.com/v2/user", expect.objectContaining({
    headers: { Authorization: "Bearer test-token", Accept: "application/json" }, redirect: "error", cache: "no-store", signal: expect.any(AbortSignal),
  }));
});

test("invalid, expired, oversized and unavailable profiles never produce an identity", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  for (const response of [new Response(null, { status: 401 }), new Response(null, { status: 503 }), Response.json({ name: "No ID" }), Response.json({ id: -1 }),
    Response.json({ id: 1 }, { headers: { "content-length": "999999" } }), new Response(" ".repeat(64_001)), new Response("not JSON"), Response.json({ id: Number.MAX_SAFE_INTEGER + 1 })]) {
    fetch.mockResolvedValueOnce(response);
    expect(await dribbbleProfile("test-token")).toBeNull();
  }
  fetch.mockRejectedValueOnce(new Error("offline"));
  expect(await dribbbleProfile("test-token")).toBeNull();
});
