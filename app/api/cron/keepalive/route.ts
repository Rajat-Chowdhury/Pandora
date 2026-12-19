import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// D-437: a daily anonymous read keeps the free Supabase project from pausing after 7 idle days.
// Public on purpose: it works without CRON_SECRET, and RLS gives an anonymous caller no rows.
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return Response.json({ error: "Supabase is not configured." }, { status: 503, headers });
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.from("tags").select("id").limit(1);
  if (error) return Response.json({ error: "Database unreachable." }, { status: 502, headers });
  return Response.json({ ok: true }, { headers });
}
