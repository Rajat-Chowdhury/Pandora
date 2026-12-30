import type { Db } from "@/lib/db";

/** Fixed database policies, shared across instances. Protection failure always refuses work. */
export async function sharedRateLimit(supabase: Db, operation: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("check_rate_limit", { p_operation: operation });
    return !error && data === true;
  } catch { return false; }
}

export const LIMIT_MESSAGE = "Request limit reached or safety checks unavailable. Please try again shortly.";

/** Advisory preflight only: inserts enforce the same caps atomically in Postgres. */
export async function saveCapacity(supabase: Db): Promise<string | null> {
  try {
    const { data, error } = await supabase.rpc("save_capacity");
    if (error || typeof data !== "string") return "Saving is temporarily unavailable. Please try again shortly.";
    return data || null;
  } catch { return "Saving is temporarily unavailable. Please try again shortly."; }
}
