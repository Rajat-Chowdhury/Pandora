import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { googleAuthUrl, googleSecrets } from "./google-oauth";

describe("googleAuthUrl", () => {
  const s = { state: "st", verifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk", nonce: "raw-nonce" };
  const url = new URL(googleAuthUrl("client.apps.googleusercontent.com", "https://pandora.test/auth/google", s));
  const q = url.searchParams;

  it("sends Google back to Pandora's own callback", () => {
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(q.get("redirect_uri")).toBe("https://pandora.test/auth/google");
    expect(q.get("scope")).toBe("openid email profile");
    expect(q.get("state")).toBe("st");
  });

  it("hashes the nonce and derives the PKCE challenge (RFC 7636 example)", () => {
    expect(q.get("nonce")).toBe(createHash("sha256").update("raw-nonce").digest("hex"));
    expect(q.get("code_challenge")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    expect(q.get("code_challenge_method")).toBe("S256");
  });

  it("makes fresh secrets each time", () => expect(googleSecrets().state).not.toBe(googleSecrets().state));
});
