import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// Legacy password recovery only (email auth is disabled). Never an expensive-operation fallback.
const hits = new Map<string, number[]>();

/** True when `key` has made fewer than `limit` calls in the last `windowMs` on this instance; records this call. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const ok = recent.length < limit;
  if (ok) recent.push(now);
  hits.set(key, recent);
  return ok;
}

/** Fixed database policies, shared across instances. Protection failure always refuses work. */
export async function sharedRateLimit(supabase: SupabaseClient<Database>, operation: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("check_rate_limit", { p_operation: operation });
    return !error && data === true;
  } catch { return false; }
}

export const LIMIT_MESSAGE = "Request limit reached or safety checks unavailable. Please try again shortly.";

/** Advisory preflight only: inserts enforce the same caps atomically in Postgres. */
export async function saveCapacity(supabase: SupabaseClient<Database>): Promise<string | null> {
  try {
    const { data, error } = await supabase.rpc("save_capacity");
    if (error || typeof data !== "string") return "Saving is temporarily unavailable. Please try again shortly.";
    return data || null;
  } catch { return "Saving is temporarily unavailable. Please try again shortly."; }
}
