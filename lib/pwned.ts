import { createHash } from "node:crypto";

/** True when the hash suffix appears in a HaveIBeenPwned range response ("SUFFIX:COUNT" lines). */
export const inRange = (body: string, suffix: string) =>
  body.split("\n").some(line => line.slice(0, 35).toUpperCase() === suffix && Number(line.slice(36)) > 0);

/**
 * Leaked-password check (D-280) — Supabase's built-in one needs the Pro plan. k-anonymity: only the first 5 hex
 * characters of the SHA-1 leave the server. Fails open: if the API is down, sign-up still works.
 */
export async function isPwned(password: string) {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(3000), cache: "no-store",
    });
    return response.ok && inRange(await response.text(), hash.slice(5));
  } catch {
    return false;
  }
}
