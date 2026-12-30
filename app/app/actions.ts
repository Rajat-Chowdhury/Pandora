"use server";

import { withWorkspaceOperation } from "@/lib/workspace-operation";
import { previewLinkFor, saveItemFor, setFavoriteFor, setItemTagsFor, type LinkPreview, type SaveInput } from "@/lib/library";
import { classifyProbe, isDue, nextHealth, type Health } from "@/lib/link-health";
import { sharedRateLimit, LIMIT_MESSAGE } from "@/lib/rate-limit";
import { safeFetch } from "@/lib/safe-fetch";
import { createClient } from "@/lib/db";
import { removeThumbs } from "@/lib/thumbs";
import { rootColor, slugifyTagPath, tagAncestors } from "@/lib/tags";

type Fail = { error: string };
export type { LinkPreview, SaveInput };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims.sub ?? null };
}

export async function previewLink(raw: string, operationId?: string): Promise<LinkPreview | (Fail & {cancelled?:true})> {
  const {supabase,userId}=await session();
  return withWorkspaceOperation(supabase,"add",operationId,()=>previewLinkFor(supabase,userId,raw));
}

export async function saveItem(input: SaveInput): Promise<{ id: string } | (Fail & { duplicateId?: string })> {
  const {supabase,userId}=await session();
  return withWorkspaceOperation(supabase,"add",input?.operationId,()=>saveItemFor(supabase,userId,input));
}

/** Deletes links and their thumbnails: Undo after an add, or Delete on a card. RLS limits it to the caller's own. */
export async function deleteItems(ids: string[]): Promise<{ deleted: number } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!ids.length || ids.length > 500) return { error: "Nothing to delete." };
  if (!await sharedRateLimit(supabase,"save")) return { error: LIMIT_MESSAGE };
  const { data, error } = await supabase.from("items").delete().in("id", ids).select("thumb_path");
  if (error) return { error: "Couldn't delete. Try again." };
  const thumbs = (data ?? []).flatMap((i) => (i.thumb_path ? [i.thumb_path] : []));
  await removeThumbs(supabase, thumbs); // links and tags go with the items (on delete cascade)
  return { deleted: data?.length ?? 0 };
}

/** Detail panel edits: title and note. RLS limits it to your own links. */
export async function updateItem(id: string, fields: { title?: string; note?: string }): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "save")) return { error: LIMIT_MESSAGE };
  const patch: { title?: string | null; note?: string | null } = {};
  if (fields.title !== undefined) patch.title = fields.title.trim().slice(0, 300) || null;
  if (fields.note !== undefined) patch.note = fields.note.trim().slice(0, 5000) || null;
  const { error } = await supabase.from("items").update(patch).eq("id", id);
  return error ? { error: "Couldn't save that. Try again." } : { ok: true };
}

/** Heart or un-heart one of your links (D-211). RLS limits it to your own. */
export async function setFavorite(id: string, favorite: boolean): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  return setFavoriteFor(supabase, userId, id, favorite);
}

/** Manual link between two of your links ("Link to…" in the detail panel). Stored once per pair, smaller id first. */
export async function linkItems(a: string, b: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase,"save")) return { error: LIMIT_MESSAGE };
  if (a === b) return { error: "A link can't connect to itself." };
  const [source_id, target_id] = [a, b].sort();
  const { error } = await supabase.from("item_links").insert({ source_id, target_id });
  return error && error.code !== "23505" ? { error: "Couldn't connect them. Try again." } : { ok: true };
}

export async function unlinkItems(a: string, b: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase,"save")) return { error: LIMIT_MESSAGE };
  const [source_id, target_id] = [a, b].sort();
  const { error } = await supabase.from("item_links").delete().eq("source_id", source_id).eq("target_id", target_id);
  return error ? { error: "Couldn't disconnect them. Try again." } : { ok: true };
}

/** Undo for "Tag all untagged" (D-108): removes every tag from these links, so they're orphans again. */
export async function clearTags(ids: string[]): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!ids.length || ids.length > 500) return { error: "Nothing to undo." };
  if (!await sharedRateLimit(supabase,"save")) return { error: LIMIT_MESSAGE };
  const { error } = await supabase.from("item_tags").delete().in("item_id", ids); // RLS: only your own items' tags
  return error ? { error: "Couldn't undo. Try again." } : { ok: true };
}

/** Replaces an item's tags, e.g. tagging an orphan from the graph. RLS limits this to the caller's own items. */
export async function setItemTags(itemId: string, tags: string[]): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  return setItemTagsFor(supabase, userId, itemId, tags);
}

/**
 * Monthly dead-link check (D-106), 10 links per call, run from the workspace when you open it. No AI and no cron:
 * each link is checked at most monthly, and a failure is re-checked a day later before the link counts as dead.
 */
export async function checkLinks(): Promise<{ checked: number; dead: number; remaining: boolean }> {
  const { supabase, userId } = await session();
  const none = { checked: 0, dead: 0, remaining: false };
  if (!userId || !await sharedRateLimit(supabase, "health")) return none;
  const { data } = await supabase.from("items").select("id,url,health,checked_at").order("checked_at", { ascending: true, nullsFirst: true }).limit(200);
  const due = (data ?? []).filter((i) => isDue(i.health as Health, i.checked_at)).slice(0, 10);
  if (!due.length) return none;

  const now = Date.now();
  const checked_at = new Date(now).toISOString();
  const results = await Promise.all(
    due.map(async (i) => {
      let err: unknown = null;
      try {
        await safeFetch(i.url, { maxBytes: 65_536, timeoutMs: 8000, accept: "text/html,*/*;q=0.8" }); // the first 64 KB is proof enough
      } catch (e) {
        err = e;
      }
      const health = nextHealth(i.health as Health, classifyProbe(err), i.checked_at ? now - Date.parse(i.checked_at) : Infinity);
      await supabase.from("items").update({ health, checked_at }).eq("id", i.id);
      return health;
    }),
  );
  return { checked: due.length, dead: results.filter((h) => h === "dead").length, remaining: due.length === 10 };
}

const TAG_FAIL = { error: "Couldn't change that tag. Try again." };

/** Rename a tag and its children (D-147). If the new name already exists, the two are merged. */
export async function renameTag(from: string, to: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "save")) return { error: LIMIT_MESSAGE };
  const target = slugifyTagPath(to);
  if (!target) return { error: "Give the tag a name with letters or numbers." };
  if (target === from) return { ok: true };
  if (target.startsWith(`${from}/`)) return { error: "A tag can't move inside itself." };
  const { error } = await supabase.rpc("rename_tag", { p_from: from, p_to: target });
  if (error) return TAG_FAIL;
  return (await ensureAncestors(supabase, target)) ? { ok: true } : TAG_FAIL;
}

/** Merge one tag into another (D-147): its links move over and its name becomes an alias, so it can't come back. */
export async function mergeTag(from: string, into: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "save")) return { error: LIMIT_MESSAGE };
  if (from === into || into.startsWith(`${from}/`)) return { error: "A tag can't merge into itself or its own child." };
  const { error } = await supabase.rpc("merge_tag", { p_from: from, p_into: into });
  return error ? TAG_FAIL : { ok: true };
}

/** A renamed tag's parents must exist, and a tag that became a root needs a colour. */
async function ensureAncestors(supabase: Awaited<ReturnType<typeof createClient>>, path: string) {
  const chain = tagAncestors(path);
  const [{ data: have }, { count: roots }] = await Promise.all([
    supabase.from("tags").select("path,color").in("path", chain),
    supabase.from("tags").select("*", { count: "exact", head: true }).not("path", "like", "%/%"),
  ]);
  const known = new Map((have ?? []).map((t) => [t.path, t.color]));
  const missing = chain.filter((p) => !known.has(p)).map((p) => ({ path: p, color: p.includes("/") ? null : rootColor(roots ?? 0) }));
  if (missing.length && (await supabase.from("tags").insert(missing)).error) return false;
  const root = chain[0];
  if (known.has(root) && !known.get(root)) return !(await supabase.from("tags").update({ color: rootColor(Math.max(0, (roots ?? 1) - 1)) }).eq("path", root)).error;
  return true;
}
