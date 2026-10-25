import { createClient } from "@/lib/supabase/server";
import { sharedRateLimit, LIMIT_MESSAGE } from "@/lib/rate-limit";
import { readExportRows, serializeGraph, type GraphExport } from "@/lib/export";

export async function GET(request: Request) {
  const format = new URL(request.url).searchParams.get("format") ?? "json";
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (format !== "json" && format !== "csv" && format !== "markdown") return Response.json({ error: "Choose JSON, CSV or Markdown." }, { status: 400, headers });
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) return Response.json({ error: "Sign in to export your graph." }, { status: 401, headers });
  if (!await sharedRateLimit(supabase,"export")) return Response.json({ error: LIMIT_MESSAGE }, { status: 429, headers });
  try {
    const [items, tags, item_tags, item_links] = await Promise.all([
      readExportRows((from, to) => supabase.from("items").select("id,url,url_normalized,title,description,note,site_name,favicon_url,thumb_path,visual,colors,favorite,created_at").order("id").range(from, to)),
      readExportRows((from, to) => supabase.from("tags").select("id,path,color,created_at").order("id").range(from, to)),
      readExportRows((from, to) => supabase.from("item_tags").select("item_id,tag_id,position").order("item_id").order("tag_id").range(from, to)),
      readExportRows((from, to) => supabase.from("item_links").select("source_id,target_id,created_at").order("source_id").order("target_id").range(from, to)),
    ]);
    const graph: GraphExport = { version: 1, exported_at: new Date().toISOString(), items, tags, item_tags, item_links };
    const ext = format === "markdown" ? "md" : format;
    const type = format === "json" ? "application/json" : format === "csv" ? "text/csv" : "text/markdown";
    // shortcut: exports are buffered; stream when libraries exceed ~100k records.
    return new Response(serializeGraph(graph, format), { headers: { ...headers, "Content-Type": `${type}; charset=utf-8`, "Content-Disposition": `attachment; filename="pandora-graph.${ext}"` } });
  } catch {
    return Response.json({ error: "Couldn't export your graph. Please try again." }, { status: 500, headers });
  }
}
