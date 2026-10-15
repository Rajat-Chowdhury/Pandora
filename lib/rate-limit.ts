// shortcut: per-server-instance memory, so limits reset on deploy and aren't shared across Vercel instances;
// move to Supabase or Upstash if sign-ups open (D-25) and the fetcher sees abuse.
const hits = new Map<string, number[]>();

/** True when `key` has made fewer than `limit` calls in the last `windowMs`; records this call. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const ok = recent.length < limit;
  if (ok) recent.push(now);
  hits.set(key, recent);
  return ok;
}
