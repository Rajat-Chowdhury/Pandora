import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// Per-server-instance memory: resets on deploy and isn't shared across Vercel instances. Used where a shared count
// isn't worth a database round trip (thumbnail art), and as the fallback when the database can't be reached.
const hits = new Map<string, number[]>();

/** True when `key` has made fewer than `limit` calls in the last `windowMs` on this instance; records this call. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const ok = recent.length < limit;
  if (ok) recent.push(now);
  hits.set(key, recent);
  return ok;
}

/**
 * The same limit, counted in the database (D-325), so every instance shares it and a new deploy doesn't reset it.
 * The database namespaces the key by the signed-in user. If the database can't answer, this instance's memory decides.
 */
export async function sharedRateLimit(supabase: SupabaseClient<Database>, key: string, limit: number, windowMs: number): Promise<boolean> {
  const { data, error } = await supabase.rpc("hit_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: Math.ceil(windowMs / 1000) });
  return error || typeof data !== "boolean" ? rateLimit(key, limit, windowMs) : data;
}
