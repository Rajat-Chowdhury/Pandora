import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getPreview } from "@/lib/link-preview";
import { previousPopularMonth } from "@/lib/popular-month";
import type { Database } from "@/lib/database.types";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const key = process.env.SUPABASE_SECRET_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const headers = { "Cache-Control": "no-store" };
  if (!secret || !key || !url) return Response.json({ error: "Monthly refresh is not configured." }, { status: 503, headers });
  const expected = Buffer.from(`Bearer ${secret}`);
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const month = previousPopularMonth();
  try {
    const prepared = await supabase.rpc("prepare_popular_month", { p_month: month });
    if (prepared.error) throw prepared.error;
    const shortlist = await supabase.from("popular_monthly").select("url_key").eq("month", month);
    if (shortlist.error) throw shortlist.error;
    const keys = (shortlist.data ?? []).map(row => row.url_key);
    let enriched = 0;
    if (keys.length) {
      const pending = await supabase.from("popular_resources").select("url_key,url").in("url_key", keys).eq("status", "pending").eq("title", "").limit(20);
      if (pending.error) throw pending.error;
      // Bound concurrent SSRF-guarded metadata fetches; never read private item metadata or ask AI.
      const rows = pending.data ?? [];
      for (let i = 0; i < rows.length; i += 4) await Promise.all(rows.slice(i, i + 4).map(async row => {
        const preview = await getPreview(new URL(row.url));
        const result = await supabase.from("popular_resources").update({
          title: preview.title, description: preview.description, site_name: preview.siteName,
          image: preview.image?.startsWith("https://") && preview.image.length <= 2000 ? preview.image : null,
        }).eq("url_key", row.url_key).eq("status", "pending").eq("title", "");
        if (result.error) throw result.error;
        enriched++;
      }));
    }
    // Only previously reviewed resources publish; approval of new candidates remains a manual step.
    const published = await supabase.rpc("publish_popular_month", { p_month: month });
    if (published.error) throw published.error;
    return Response.json({ month, candidates: keys.length, enriched }, { headers });
  } catch {
    console.error("Popular monthly refresh failed", { month });
    return Response.json({ error: "Monthly refresh failed. Retry the protected job." }, { status: 500, headers });
  }
}
