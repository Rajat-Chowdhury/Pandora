import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// AI keys are sealed with AES-256-GCM before they reach the database (D-70). Only the server holds AI_KEY_SECRET.
function keyFrom(secret: string | undefined) {
  const key = Buffer.from(secret ?? "", "base64");
  if (key.length !== 32) throw new Error("AI_KEY_SECRET must be 32 bytes, base64-encoded");
  return key;
}

/** Encrypts `plain`; output is base64(iv | auth tag | ciphertext). */
export function seal(plain: string, secret = process.env.AI_KEY_SECRET) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Decrypts `seal` output; throws if it was tampered with or sealed under another secret. */
export function open(sealed: string, secret = process.env.AI_KEY_SECRET) {
  const raw = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

/** httpOnly cookie carrying "state.verifier" between /ai/connect and /ai/callback. */
export const PKCE_COOKIE = "or_pkce";

/** PKCE (RFC 7636): a random verifier and its S256 challenge, both base64url. */
export const pkceVerifier = () => randomBytes(32).toString("base64url");
export const pkceChallenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");
