"use server";

import { withWorkspaceOperation, currentOperation, checkOperation } from "@/lib/workspace-operation";
import { getPreview, storeThumbnail, type Preview } from "@/lib/link-preview";
import { classifyProbe, isDue, nextHealth, type Health } from "@/lib/link-health";
import { sharedRateLimit, saveCapacity, LIMIT_MESSAGE } from "@/lib/rate-limit";
import { safeFetch } from "@/lib/safe-fetch";
import { createClient } from "@/lib/supabase/server";
import { canonicalTag, rootColor, slugifyTagPath, tagAncestors } from "@/lib/tags";
import { normalizeUrl, parseUrl } from "@/lib/url";

type Fail = { error: string };
export type LinkPreview = Preview & { url: string; duplicate: { id: string; title: string | null } | null };
export type SaveInput = { url: string; title?: string; description?: string; note?: string; image?: string | null; favicon?: string | null; siteName?: string; tags: string[]; source?: "capture" | "import" | "popular"; /** Saved untagged while the AI was down; tag it when the AI is back (D-103). */ needsTag?: boolean; operationId?: string };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims.sub ?? null };
}

export async function previewLink(raw: string, operationId?: string): Promise<LinkPreview | (Fail & {cancelled?:true})> {
  const {supabase}=await session();
  return withWorkspaceOperation(supabase,"add",operationId,()=>previewLinkInside(raw));
}

async function previewLinkInside(raw: string): Promise<LinkPreview | Fail> {
  checkOperation();
  if (typeof raw!=="string" || raw.length>2000) return { error: "Use a web link up to 2,000 characters." };
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "preview")) return { error: LIMIT_MESSAGE };
  const url = parseUrl(raw);
  if (!url) return { error: "That doesn't look like a web link." };

  // Tagging is manual for now (D-47); LLM tagging plugs in here later (docs/LLM_TAGGING.md).
  const [{ data: dup }, preview] = await Promise.all([
    supabase.from("items").select("id,title").eq("url_normalized", normalizeUrl(url)).maybeSingle(),
    getPreview(url),
  ]);
  checkOperation();
  return { ...preview, url: url.href, duplicate: dup };
}

export async function saveItem(input: SaveInput): Promise<{ id: string } | (Fail & { duplicateId?: string })> {
  const {supabase}=await session();
  return withWorkspaceOperation(supabase,"add",input?.operationId,()=>saveItemInside(input));
}

async function saveItemInside(input:SaveInput): Promise<{id:string}|(Fail&{duplicateId?:string})> {
  checkOperation();
  if (!input || typeof input.url !== "string" || input.url.length>2000 || !Array.isArray(input.tags)
    || input.tags.length>10 || input.tags.some(t=>typeof t!=="string" || t.length>120)) return { error: "Use a valid link and up to 10 tags." };
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "save")) return { error: LIMIT_MESSAGE };
  const url = parseUrl(input.url);
  if (!url) return { error: "That doesn't look like a web link." };

  // Bulk import sends only the URL; fetch what the dialog would have shown.
  const { data: existing } = await supabase.from("items").select("id").eq("url_normalized",normalizeUrl(url)).maybeSingle();
  if (existing) return { error: "Already saved.", duplicateId: existing.id };
  const capacity = await saveCapacity(supabase);
  if (capacity) return { error: capacity };
  if (input.source !== undefined && !["capture", "import", "popular"].includes(input.source)) return { error: "Unknown save source." };
  if (!input.title && !await sharedRateLimit(supabase,"preview")) return { error: LIMIT_MESSAGE };
  const meta = input.title ? null : await getPreview(url);
  const clip = (s: string | null | undefined, n: number) => typeof s==="string" ? s.trim().slice(0,n) || null : null;

  const fields = {
      url: url.href,
      url_normalized: normalizeUrl(url),
      title: clip(input.title ?? meta?.title, 300),
      description: clip(input.description ?? meta?.description, 1000),
      note: clip(input.note, 5000),
      site_name: clip(input.siteName ?? meta?.siteName, 120),
      favicon_url: clip(input.favicon ?? meta?.favicon, 2000),
      needs_tag: input.needsTag ?? false,
    };
  checkOperation();
  const operation=currentOperation();
  if(!operation)return {error:"Add safety checks are unavailable. Try again shortly."};
  const saved=await operation.admin.rpc("insert_operation_item",{p_user:userId,p_operation:operation.id,p_item:{...fields,save_source:input.source??"capture"}});
  const error=saved.error;
  const item=typeof saved.data==="string"?{id:saved.data}:null;

  if (error?.code === "23505") {
    const { data: dup } = await supabase.from("items").select("id").eq("url_normalized", normalizeUrl(url)).single();
    return { error: "Already saved.", duplicateId: dup?.id };
  }
  if (error || !item) return { error: "Couldn't save that link. Try again." };

  const tagError = await attachTags(supabase, item.id, input.tags);
  const image = input.image ?? meta?.image;
  const thumb = image && !currentOperation()?.signal.aborted ? await storeThumbnail(supabase, userId, item.id, image) : null;
  if (thumb) await supabase.from("items").update({ thumb_path: thumb }).eq("id", item.id);

  return tagError ? { error: `Saved, but tags failed: ${tagError}` } : { id: item.id };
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
  if (thumbs.length) await supabase.storage.from("thumbs").remove(thumbs); // links and tags go with the items (on delete cascade)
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

/** The share prompt was shown and answered (D-213); it doesn't come back. */
export async function markSharePrompted(): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const { error } = await supabase.from("profiles").update({ share_prompted_at: new Date().toISOString() }).eq("id", userId);
  return error ? { error: "Couldn't save that." } : { ok: true };
}

/** Heart or un-heart one of your links (D-211). RLS limits it to your own. */
export async function setFavorite(id: string, favorite: boolean): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (typeof id !== "string" || typeof favorite !== "boolean") return { error: "Couldn't update that. Try again." };
  if (!await sharedRateLimit(supabase, "save")) return { error: LIMIT_MESSAGE };
  const { error } = await supabase.from("items").update({ favorite }).eq("id", id);
  return error ? { error: "Couldn't update that. Try again." } : { ok: true };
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
  if (!Array.isArray(tags) || tags.length>10 || tags.some(t=>typeof t!=="string" || t.length>120)) return { error: "Choose up to 10 tags." };
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "save")) return { error: LIMIT_MESSAGE };

  const { data: item } = await supabase.from("items").select("id").eq("id", itemId).maybeSingle();
  if (!item) return { error: "That link no longer exists." };
  const tagError = await attachTags(supabase, itemId, tags, true);
  if (tagError) return { error: `Couldn't save tags: ${tagError}` };
  // If the AI tagged this link, record what you changed it to (LLM_TAGGING §8 accuracy). No row = nothing happens.
  await supabase.from("tag_suggestions").update({ final: tags.map(slugifyTagPath).filter(Boolean) }).eq("item_id", itemId);
  return { ok: true };
}

/** Creates every node of each nested tag (D-07/D-08) and links the item to its leaf tags, in order (D-11). */
async function attachTags(supabase: Awaited<ReturnType<typeof createClient>>, itemId: string, raw: string[], replace=false) {
  const replaceTags=(ids:string[])=>{
    checkOperation();
    const operation=currentOperation();
    return operation?.kind==="retag"
      ? supabase.rpc("replace_operation_tags",{p_item_id:itemId,p_tag_ids:ids,p_operation:operation.id})
      : supabase.rpc("replace_item_tags",{p_item_id:itemId,p_tag_ids:ids});
  };
  const slugs = raw.map(slugifyTagPath).filter(Boolean);
  if (!slugs.length) {
    if (!replace) return null;
    const {error}=await replaceTags([]);
    return error ? "Could not update tags." : null;
  }
  // Every save path (typed, AI, import, Popular) folds similar words onto one branch (D-75).
  const [{ data: mine }, { data: aliasRows }] = await Promise.all([supabase.from("tags").select("path"), supabase.from("tag_aliases").select("alias,tags(path)")]);
  const existing = (mine ?? []).map((t) => t.path);
  // A merged-away name (D-147) goes straight to the tag it was merged into.
  const aliases = new Map((aliasRows ?? []).flatMap((a) => (a.tags ? [[a.alias, a.tags.path] as const] : [])));
  const leaves = [...new Set(slugs.map((s) => aliases.get(s) ?? canonicalTag(s, existing)))].slice(0, 10);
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
    if (error) return "The tag limit was reached or tags could not be saved.";
  }

  const { data: ids } = await supabase.from("tags").select("id,path").in("path", leaves);
  const rows = (ids ?? []).map((t) => ({ item_id: itemId, tag_id: t.id, position: leaves.indexOf(t.path) }));
  if (replace) {
    if (rows.length!==leaves.length) return "Could not find all selected tags.";
    const {error}=await replaceTags(rows.sort((a,b)=>a.position-b.position).map(r=>r.tag_id));
    return error ? "The tag limit was reached or tags could not be saved." : null;
  }
  const { error } = await supabase.from("item_tags").insert(rows);
  return error ? "The tag limit was reached or tags could not be saved." : null;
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
