import { NextResponse, type NextRequest } from "next/server";
import { saveItem } from "@/app/app/actions";
import { createClient } from "@/lib/supabase/server";
import seed from "@/supabase/seed/collectui.json";

const MARK = "[seed:collectui]";

/**
 * Dev-only test data: GET /dev/seed saves supabase/seed/collectui.json into the signed-in account through the
 * real save path (normalise, tags, thumbnails). GET /dev/seed?reset=1 deletes those links and their thumbnails.
 */
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") return new NextResponse(null, { status: 404 });

  if (request.nextUrl.searchParams.has("reset")) {
    const supabase = await createClient();
    const { data: items, error } = await supabase.from("items").delete().like("note", `%${MARK}%`).select("thumb_path");
    if (error) return NextResponse.json({ error: error.message }, { status: 401 });
    const thumbs = (items ?? []).flatMap((i) => (i.thumb_path ? [i.thumb_path] : []));
    if (thumbs.length) await supabase.storage.from("thumbs").remove(thumbs);
    return NextResponse.json({ deleted: items?.length ?? 0, thumbnailsRemoved: thumbs.length, note: "Tags are kept." });
  }

  const failed: { title: string; error: string }[] = [];
  for (const item of seed) {
    const res = await saveItem({ ...item, source: "import" });
    if (!("id" in res)) failed.push({ title: item.title, error: res.error });
  }
  return NextResponse.json({ saved: seed.length - failed.length, total: seed.length, failed });
}
