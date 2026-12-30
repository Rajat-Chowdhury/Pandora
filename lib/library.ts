import "server-only";
import type { AdminDb, Db } from "@/lib/db";
import { readExportRows } from "@/lib/export";
import type { GraphItem } from "@/lib/graph";
import { checkOperation, currentOperation } from "@/lib/workspace-operation";
import { classifyProbe, isDue, nextHealth, type Health } from "@/lib/link-health";
import { getPreview, storeThumbnail, type Preview } from "@/lib/link-preview";
import { sharedRateLimit, saveCapacity, LIMIT_MESSAGE } from "@/lib/rate-limit";
import { safeFetch } from "@/lib/safe-fetch";
import { canonicalTag, rootColor, slugifyTagPath, tagAncestors } from "@/lib/tags";
import { removeThumbs } from "@/lib/thumbs";
import { normalizeUrl, parseUrl } from "@/lib/url";

// The rules for saving and tagging, shared by the app (app/app/actions.ts) and the MCP connector (lib/mcp-server.ts).
// Callers pass the verified account; nothing here reads a session or accepts an account from input.

type Fail = { error: string };
export type LinkPreview = Preview & { url: string; duplicate: { id: string; title: string | null } | null };
export type SaveInput = { url: string; title?: string; description?: string; note?: string; image?: string | null; favicon?: string | null; siteName?: string; tags: string[]; source?: "capture" | "import"; /** Saved untagged while the AI was down; tag it when the AI is back (D-103). */ needsTag?: boolean; operationId?: string; /** The AI sentence on what the page looks like (D-415). */ visual?: string };

/** What a link's page says about itself, and whether you already saved it. */
export async function previewLinkFor(supabase: Db, userId: string | null, raw: string): Promise<LinkPreview | Fail> {
  checkOperation();
  if (typeof raw!=="string" || raw.length>2000) return { error: "Use a web link up to 2,000 characters." };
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

/** Saves one link inside the caller's running Add operation (withWorkspaceOperation). */
export async function saveItemFor(supabase: Db, userId: string | null, input: SaveInput): Promise<{id:string}|(Fail&{duplicateId?:string})> {
  checkOperation();
  if (!input || typeof input.url !== "string" || input.url.length>2000 || !Array.isArray(input.tags)
    || input.tags.length>10 || input.tags.some(t=>typeof t!=="string" || t.length>120)) return { error: "Use a valid link and up to 10 tags." };
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "save")) return { error: LIMIT_MESSAGE };
  const url = parseUrl(input.url);
  if (!url) return { error: "That doesn't look like a web link." };

  // Bulk import sends only the URL; fetch what the dialog would have shown.
  const { data: existing } = await supabase.from("items").select("id").eq("url_normalized",normalizeUrl(url)).maybeSingle();
  if (existing) return { error: "Already saved.", duplicateId: existing.id };
  const capacity = await saveCapacity(supabase);
  if (capacity) return { error: capacity };
  if (input.source !== undefined && !["capture", "import"].includes(input.source)) return { error: "Unknown save source." };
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
  const visual = clip(input.visual, 300);
  if (thumb || visual) await supabase.from("items").update({ ...(thumb && { thumb_path: thumb.path, colors: thumb.colors.length ? thumb.colors : null }), ...(visual && { visual }) }).eq("id", item.id);

  return tagError ? { error: `Saved, but tags failed: ${tagError}` } : { id: item.id };
}

/** Heart or un-heart a link (D-211). RLS limits it to the account's own. */
export async function setFavoriteFor(supabase: Db, userId: string | null, id: string, favorite: boolean): Promise<{ ok: true } | Fail> {
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (typeof id !== "string" || typeof favorite !== "boolean") return { error: "Couldn't update that. Try again." };
  if (!await sharedRateLimit(supabase, "save")) return { error: LIMIT_MESSAGE };
  const { error } = await supabase.from("items").update({ favorite }).eq("id", id);
  return error ? { error: "Couldn't update that. Try again." } : { ok: true };
}

/** Deletes links and their thumbnails. RLS limits it to the account's own; `deadOnly` also spares any link not confirmed dead. */
export async function deleteItemsFor(supabase: Db, userId: string | null, ids: string[], deadOnly = false): Promise<{ deleted: number } | Fail> {
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!ids.length || ids.length > 500) return { error: "Nothing to delete." };
  if (!await sharedRateLimit(supabase,"save")) return { error: LIMIT_MESSAGE };
  const remove = supabase.from("items").delete().in("id", ids);
  const { data, error } = await (deadOnly ? remove.eq("health", "dead") : remove).select("thumb_path");
  if (error) return { error: "Couldn't delete. Try again." };
  const thumbs = (data ?? []).flatMap((i) => (i.thumb_path ? [i.thumb_path] : []));
  await removeThumbs(supabase, thumbs); // links and tags go with the items (on delete cascade)
  return { deleted: data?.length ?? 0 };
}

/** Checks up to 10 links that are due (D-106): each at most monthly, and a failure again a day later before it counts as dead. */
export async function checkLinksFor(supabase: Db, userId: string | null): Promise<{ checked: number; dead: number; remaining: boolean } | Fail> {
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "health")) return { error: LIMIT_MESSAGE };
  const { data, error } = await supabase.from("items").select("id,url,health,checked_at").order("checked_at", { ascending: true, nullsFirst: true }).limit(200);
  if (error) return { error: "Couldn't check your links. Try again." };
  const due = data.filter((i) => isDue(i.health as Health, i.checked_at)).slice(0, 10);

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

/** Every saved link, oldest first. RLS limits it to the account's own. */
export async function loadItems(supabase: AdminDb): Promise<GraphItem[]> {
  const rows = await readExportRows((from,to)=>supabase.from("items").select("id,url,title,description,note,site_name,thumb_path,visual,colors,needs_tag,health,favorite,created_at,item_tags(position,tags(path))").order("created_at").order("id").range(from,to));
  return rows.map((r) => ({
    id: r.id,
    url: r.url,
    title: r.title ?? new URL(r.url).hostname,
    description: r.description,
    note: r.note,
    host: r.site_name ?? new URL(r.url).hostname.replace(/^www\./, ""),
    thumb: r.thumb_path,
    visual: r.visual,
    colors: r.colors,
    needsTag: r.needs_tag,
    health: r.health as GraphItem["health"],
    favorite: r.favorite,
    added: r.created_at,
    tags: [...r.item_tags].sort((a, b) => a.position - b.position).flatMap((it) => (it.tags ? [it.tags.path] : [])),
  }));
}

/** Replaces an item's tags. RLS limits this to the account's own items. */
export async function setItemTagsFor(supabase: Db, userId: string | null, itemId: string, tags: string[]): Promise<{ ok: true } | Fail> {
  if (!Array.isArray(tags) || tags.length>10 || tags.some(t=>typeof t!=="string" || t.length>120)) return { error: "Choose up to 10 tags." };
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
async function attachTags(supabase: Db, itemId: string, raw: string[], replace=false) {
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
  // Every save path (typed, AI, import) folds similar words onto one branch (D-75).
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
