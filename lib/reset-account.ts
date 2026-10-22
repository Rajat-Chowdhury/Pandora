import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Only the server may inspect auth.users; this RPC grants no access to anonymous clients.
 * Null when SUPABASE_SECRET_KEY isn't set: the reset then sends as usual (Supabase emails only real accounts).
 */
export async function resetAccountExists(email: string): Promise<boolean | null> {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.rpc("reset_account_exists", { p_email: email });
  if (error || typeof data !== "boolean") throw new Error("Reset account lookup unavailable");
  return data;
}
