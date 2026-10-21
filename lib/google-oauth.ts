import { createHash, randomBytes } from "node:crypto";

export const GOOGLE_COOKIE = "pandora-google";
const b64url = (buf: Buffer) => buf.toString("base64url");
const sha256 = (s: string) => createHash("sha256").update(s);

/** One-time secrets for a Google sign-in: CSRF state, PKCE verifier, raw nonce (Supabase checks its SHA-256). */
export const googleSecrets = () => ({ state: b64url(randomBytes(24)), verifier: b64url(randomBytes(32)), nonce: b64url(randomBytes(24)) });

/**
 * Google's consent URL with Pandora's own callback (D-287), so the account chooser names Pandora's address instead
 * of `<project>.supabase.co`. The ID token carries the hashed nonce; Supabase gets the raw one.
 */
export function googleAuthUrl(clientId: string, redirectUri: string, s: { state: string; verifier: string; nonce: string }) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: s.state,
    nonce: sha256(s.nonce).digest("hex"),
    code_challenge: b64url(sha256(s.verifier).digest()),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}
