import { randomBytes } from "node:crypto";
import { expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { open, pkceChallenge, pkceVerifier, seal } = await import("./secret-box");

const secret = randomBytes(32).toString("base64");

test("round-trips a key and never stores it in the clear", () => {
  const sealed = seal("sk-or-v1-abc123", secret);
  expect(sealed).not.toContain("abc123");
  expect(open(sealed, secret)).toBe("sk-or-v1-abc123");
  expect(seal("same", secret)).not.toBe(seal("same", secret)); // fresh IV each time
});

test("rejects tampering, a wrong secret and a malformed secret", () => {
  const sealed = Buffer.from(seal("key", secret), "base64");
  sealed[sealed.length - 1] ^= 1;
  expect(() => open(sealed.toString("base64"), secret)).toThrow();
  expect(() => open(seal("key", secret), randomBytes(32).toString("base64"))).toThrow();
  expect(() => seal("key", "too-short")).toThrow("AI_KEY_SECRET");
  expect(() => seal("key", undefined)).toThrow("AI_KEY_SECRET");
});

test("PKCE challenge matches RFC 7636's worked example", () => {
  expect(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  expect(pkceVerifier()).toMatch(/^[A-Za-z0-9_-]{43}$/);
});
