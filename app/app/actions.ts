"use server";

import { getPreview, storeThumbnail, type Preview } from "@/lib/link-preview";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { canonicalTag, rootColor, slugifyTagPath, tagAncestors } from "@/lib/tags";
import { normalizeUrl, parseUrl } from "@/lib/url";

type Fail = { error: string };
export type LinkPreview = Preview & { url: string; duplicate: { id: string; title: string | null } | null };
export type SaveInput = { url: string; title?: string; description?: string; note?: string; image?: string | null; favicon?: string | null; siteName?: string; tags: string[]; /** Saved untagged while the AI was down; tag it when the AI is back (D-103). */ needsTag?: boolean };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims.sub ?? null };
}

export async function previewLink(raw: string): Promise<LinkPreview | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`preview:${userId}`, 60, 60_000)) return { error: "Too many links at once. Wait a minute." };
  const url = parseUrl(raw);
  if (!url) return { error: "That doesn't look like a web link." };

  // Tagging is manual for now (D-47); LLM tagging plugs in here later (docs/LLM_TAGGING.md).
  const [{ data: dup }, preview] = await Promise.all([
    supabase.from("items").select("id,title").eq("url_normalized", normalizeUrl(url)).maybeSingle(),
    getPreview(url),
  ]);
  return { ...preview, url: url.href, duplicate: dup };
}

export async function saveItem(input: SaveInput): Promise<{ id: string } | (Fail & { duplicateId?: string })> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`save:${userId}`, 120, 60_000)) return { error: "Too many saves at once. Wait a minute." };
  const url = parseUrl(input.url);
  if (!url) return { error: "That doesn't look like a web link." };

  // Bulk import sends only the URL; fetch what the dialog would have shown.
  const meta = input.title ? null : await getPreview(url);
  const clip = (s: string | null | undefined, n: number) => s?.trim().slice(0, n) || null;

  const { data: item, error } = await supabase
    .from("items")
    .insert({
      url: url.href,
      url_normalized: normalizeUrl(url),
      title: clip(input.title ?? meta?.title, 300),
      description: clip(input.description ?? meta?.description, 1000),
      note: clip(input.note, 5000),
      site_name: clip(input.siteName ?? meta?.siteName, 120),
      favicon_url: clip(input.favicon ?? meta?.favicon, 2000),
      needs_tag: input.needsTag ?? false,
    })
    .select("id")
    .single();

  if (error?.code === "23505") {
    const { data: dup } = await supabase.from("items").select("id").eq("url_normalized", normalizeUrl(url)).single();
    return { error: "Already saved.", duplicateId: dup?.id };
  }
  if (error || !item) return { error: "Couldn't save that link. Try again." };

  const tagError = await attachTags(supabase, item.id, input.tags);
  const image = input.image ?? meta?.image;
  const thumb = image ? await storeThumbnail(supabase, userId, item.id, image) : null;
  if (thumb) await supabase.from("items").update({ thumb_path: thumb }).eq("id", item.id);

  return tagError ? { error: `Saved, but tags failed: ${tagError}` } : { id: item.id };
}

/** Deletes links and their thumbnails: Undo after an add, or Delete on a card. RLS limits it to the caller's own. */
export async function deleteItems(ids: string[]): Promise<{ deleted: number } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!ids.length || ids.length > 500) return { error: "Nothing to delete." };
  const { data, error } = await supabase.from("items").delete().in("id", ids).select("thumb_path");
  if (error) return { error: "Couldn't delete. Try again." };
  const thumbs = (data ?? []).flatMap((i) => (i.thumb_path ? [i.thumb_path] : []));
  if (thumbs.length) await supabase.storage.from("thumbs").remove(thumbs); // links and tags go with the items (on delete cascade)
  return { deleted: data?.length ?? 0 };
}

/** Replaces an item's tags, e.g. tagging an orphan from the graph. RLS limits this to the caller's own items. */
export async function setItemTags(itemId: string, tags: string[]): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`save:${userId}`, 120, 60_000)) return { error: "Too many changes at once. Wait a minute." };

  const { data: item } = await supabase.from("items").select("id").eq("id", itemId).maybeSingle();
  if (!item) return { error: "That link no longer exists." };
  const { error } = await supabase.from("item_tags").delete().eq("item_id", itemId);
  if (error) return { error: "Couldn't update tags. Try again." };
  const tagError = await attachTags(supabase, itemId, tags);
  return tagError ? { error: `Couldn't save tags: ${tagError}` } : { ok: true };
}

/** Creates every node of each nested tag (D-07/D-08) and links the item to its leaf tags, in order (D-11). */
async function attachTags(supabase: Awaited<ReturnType<typeof createClient>>, itemId: string, raw: string[]) {
  const slugs = raw.map(slugifyTagPath).filter(Boolean);
  if (!slugs.length) return null;
  // Every save path (typed, AI, import, Popular) folds similar words onto one branch (D-75).
  const { data: mine } = await supabase.from("tags").select("path");
  const existing = (mine ?? []).map((t) => t.path);
  const leaves = [...new Set(slugs.map((s) => canonicalTag(s, existing)))].slice(0, 10);
  const paths = [...new Set(leaves.flatMap(tagAncestors))];

  const [{ data: known }, { count: roots }] = await Promise.all([
    supabase.from("tags").select("path").in("path", paths),
    supabase.from("tags").select("*", { count: "exact", head: true }).not("path", "like", "%/%"),
  ]);
  const have = new Set((known ?? []).map((t) => t.path));
  let nextRoot = roots ?? 0;
  const fresh = paths.filter((p) => !have.has(p)).map((path) => ({ path, color: path.includes("/") ? null : rootColor(nextRoot++) }));
  if (fresh.length) {
    const { error } = await supabase.from("tags").upsert(fresh, { onConflict: "user_id,path", ignoreDuplicates: true });
    if (error) return error.message;
  }

  const { data: ids } = await supabase.from("tags").select("id,path").in("path", leaves);
  const rows = (ids ?? []).map((t) => ({ item_id: itemId, tag_id: t.id, position: leaves.indexOf(t.path) }));
  const { error } = await supabase.from("item_tags").insert(rows);
  return error?.message ?? null;
}
