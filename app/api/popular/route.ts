import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_published_popular");
  if (error) return Response.json({ resources: [] }, { headers: { "Cache-Control": "no-store" } });
  return Response.json({ resources: (data ?? []).map(row => ({
    url: row.url, title: row.title, description: row.description, image: row.image ?? undefined,
    siteName: row.site_name, tags: row.tags,
  })) }, { headers: { "Cache-Control": "no-store" } });
}
