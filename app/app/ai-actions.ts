"use server";
import {createHash} from "node:crypto";
import {localSearch} from "@/lib/local-search";
import {colourWords} from "@/lib/ascii";

import { withWorkspaceOperation, checkOperation, currentOperation } from "@/lib/workspace-operation";
import { AI_MESSAGES, AiError, listModels, PROVIDERS, runAi, runJson, SHARED_DAILY_CALLS, sharedAiEnabled, type AiReason, type AiSwitch, type Provider } from "@/lib/ai";
import { parseSearch, SEARCH_SYSTEM, searchPrompt } from "@/lib/ai-search";
import { ADD_CHUNK, MAX_ADD, pickBatch, pickVisuals, TAG_SYSTEM, tagBatchPrompt } from "@/lib/ai-tags";
import { aiScreenshot, getPreview } from "@/lib/link-preview";
import { sharedRateLimit, saveCapacity, LIMIT_MESSAGE } from "@/lib/rate-limit";
import { parseOpenRouterUsage, type OpenRouterUsage } from "@/lib/openrouter-usage";
import { open, seal } from "@/lib/secret-box";
import { createClient } from "@/lib/supabase/server";
import { normalizeUrl, parseUrl, repeatedImages } from "@/lib/url";
import { saveItem, setItemTags } from "./actions";

type Fail = { error: string };
export type AiConnection = { provider: Provider; model: string | null; keyHint: string | null; status: "ok" | "error"; lastError: string | null; checkedAt: string | null };
/** Pandora AI's daily allowance for you (D-279); null when the server has no shared AI configured. */
export type SharedAi = { used: number; limit: number } | null;
/**
 * Status describes only the selected service; other connections require manual selection.
 */
export type AiStatus = { connected: false; shared: null } | { connected: true; status: "ok" | "error"; connections: AiConnection[]; selected?: Provider | "pandora"; shared: SharedAi };

/** Provider names arrive from the browser: only the known ones get through. */
const asProvider = (value: unknown): Provider | null => (PROVIDERS.includes(value as Provider) ? (value as Provider) : null);

/** Your 5 most recent hand-checked links and their tags: few-shot examples so the AI tags in your style (LLM_TAGGING §7). */
async function recentExamples(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.from("items").select("title,item_tags(position,tags(path))").eq("needs_tag", false).order("created_at", { ascending: false }).limit(25);
  return (data ?? [])
    .map((i) => ({ title: (i.title ?? "").slice(0, 120), tags: [...i.item_tags].sort((a, b) => a.position - b.position).flatMap((t) => (t.tags ? [t.tags.path] : [])) }))
    .filter((e) => e.title && e.tags.length)
    .slice(0, 5);
}

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims.sub ?? null };
}

/** Read-only billing metadata for your own OpenRouter key. No key/provider response leaves the server. */
export async function getOpenRouterUsage(): Promise<OpenRouterUsage | null> {
  try {
    const { supabase, userId } = await session();
    if (!userId || !await sharedRateLimit(supabase, "ai-usage")) return null;
    const { data } = await supabase.from("ai_connections").select("key_ciphertext").eq("user_id", userId).eq("provider", "openrouter").maybeSingle();
    if (!data) return null;
    const response = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: `Bearer ${open(data.key_ciphertext)}` }, signal: AbortSignal.timeout(5000), cache: "no-store", redirect: "error" });
    if (!response.ok) return null;
    return parseOpenRouterUsage(await response.json());
  } catch { return null; }
}

/** Settings metadata and explicit selection. Never includes the key. */
export async function getAiStatus(): Promise<AiStatus> {
  const { supabase, userId } = await session();
  if (!userId) return { connected: false, shared: null };
  const [{ data }, used] = await Promise.all([
    supabase.from("ai_connections").select("provider,model,key_hint,status,last_error,checked_at,position").order("position"),
    sharedAiEnabled() ? supabase.rpc("shared_ai_used").then((r) => r.error ? null : r.data ?? 0) : Promise.resolve(null),
  ]);
  const shared: SharedAi = used === null ? null : { used, limit: SHARED_DAILY_CALLS };
  if (!data?.length && !shared) return { connected: false, shared: null };
  const connections = (data ?? []).map((c) => ({ provider: c.provider as Provider, model: c.model, keyHint: c.key_hint, status: c.status as "ok" | "error", lastError: c.last_error, checkedAt: c.checked_at }));
  const selected = (data ?? []).find(c => c.position === 0)?.provider as Provider | undefined;
  const working = selected ? connections.some(c => c.provider === selected && c.status === "ok") : !!shared && shared.used < shared.limit;
  return { connected: true, status: working ? "ok" : "error", connections, selected: selected ?? "pandora", shared };
}

/**
 * Validates a key (by listing models, which is free), then stores it encrypted (D-70) with the best default model.
 * One connection per provider. New connections are unselected; reconnecting preserves the current selection.
 */
export async function connectWithKey(rawProvider: string, rawKey: string): Promise<{ models: string[]; model: string } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "ai-connect")) return { error: LIMIT_MESSAGE };
  const provider = asProvider(rawProvider);
  const key = typeof rawKey === "string" ? rawKey.trim() : "";
  if (!provider || key.length < 10 || key.length > 500 || /\s/.test(key)) return { error: "That doesn't look like an API key." };

  let models: string[];
  try {
    models = await listModels(provider, key);
  } catch (err) {
    return { error: err instanceof AiError ? err.message : AI_MESSAGES.unavailable };
  }
  if (!models.length) return { error: "This key works, but has no current stable models available for tagging and search." };

  const { data: rows } = await supabase.from("ai_connections").select("provider,position");
  const mine = rows?.find((r) => r.provider === provider);
  const position = mine ? mine.position : Math.max(0, ...(rows ?? []).map((r) => r.position)) + 1;
  const { error } = await supabase.from("ai_connections").upsert(
    { user_id: userId, provider, position, model: models[0], key_ciphertext: seal(key), key_hint: key.slice(-4), status: "ok", last_error: null, checked_at: new Date().toISOString() },
    { onConflict: "user_id,provider" },
  );
  return error ? { error: "Couldn't save the connection. Try again." } : { models: models.slice(0, 200), model: models[0] };
}

/** Select one owned connection, or Pandora. One upsert changes every position atomically. */
export async function selectAi(rawProvider: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "ai-select")) return { error: LIMIT_MESSAGE };
  const provider = rawProvider === "pandora" ? "pandora" : asProvider(rawProvider);
  if (!provider) return { error: "Choose a connected AI." };
  const { data, error } = await supabase.from("ai_connections").select("*").eq("user_id", userId).order("position");
  if (error || (provider !== "pandora" && !data?.some(c => c.provider === provider))) return { error: "Choose a connected AI." };
  if (!data?.length) return { ok: true };
  // shortcut: settings edits are single-user; add row-version checks if simultaneous connection editing is supported.
  const result = await supabase.from("ai_connections").upsert(data.map((c, i) => ({ ...c, position: c.provider === provider ? 0 : i + 1 })), { onConflict: "user_id,provider" });
  return result.error ? { error: "Couldn't select this AI. Try again." } : { ok: true };
}

/** Models one connected key can use (for its model picker). */
export async function listAiModels(rawProvider: string): Promise<string[] | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const provider = asProvider(rawProvider);
  if (!provider) return { error: AI_MESSAGES.not_connected };
  const { data } = await supabase.from("ai_connections").select("key_ciphertext").eq("provider", provider).maybeSingle();
  if (!data) return { error: AI_MESSAGES.not_connected };
  try {
    return (await listModels(provider, open(data.key_ciphertext))).slice(0, 200);
  } catch (err) {
    return { error: err instanceof AiError ? err.message : AI_MESSAGES.unavailable };
  }
}

export async function setAiModel(rawProvider: string, model: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const provider = asProvider(rawProvider);
  const m = typeof model === "string" ? model.trim() : "";
  if (!provider || !m || m.length > 200) return { error: "Pick a model from the list." };
  const { error } = await supabase.from("ai_connections").update({ model: m, status: "ok", last_error: null }).eq("user_id", userId).eq("provider", provider);
  return error ? { error: "Couldn't change the model. Try again." } : { ok: true };
}

/** Sends one tiny prompt on one of your keys (a fraction of a cent, or free) and records the result. */
export async function testAi(rawProvider: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "ai-test")) return { error: LIMIT_MESSAGE };
  const provider = asProvider(rawProvider);
  if (!provider) return { error: AI_MESSAGES.not_connected };
  const res = await runAi(supabase, "Reply with the single word OK.", "Are you there?", {}, provider);
  return res.ok ? { ok: true } : { error: res.message };
}

/** Removes one connection, key included. */
export async function disconnectAi(rawProvider: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const provider = asProvider(rawProvider);
  if (!provider) return { error: "Couldn't disconnect. Try again." };
  const { error } = await supabase.from("ai_connections").delete().eq("user_id", userId).eq("provider", provider);
  return error ? { error: "Couldn't disconnect. Try again." } : { ok: true };
}

export type Added = { id: string; url: string; title: string; tags: string[] };
export type AddResult =
  | { added: Added[]; skipped: { url: string; reason: string; duplicateId?: string }[]; aiDown?: string; switched?: AiSwitch }
  | { aiError: { reason: AiReason; error: string } }
  | Fail;

/**
 * Auto-add (D-102): previews up to MAX_ADD links, tags them all with one call to the user's AI (guardrails in
 * pickBatch), saves them and links each to `parentId` (a website's own node, D-100). If the AI fails, nothing is saved,
 * unless `orphanIfAiDown`: then they're saved untagged and tagged later by `tagPending` (D-103).
 * shortcut: tags from title/description only, no page-text scrub; add it if tags miss the mark.
 */
type AddOptions = { source?: "capture" | "import"; parentId?: string; extraTags?: string[]; orphanIfAiDown?: boolean; /** What you typed around the links (D-121). */ context?: string ; operationId?: string };
export async function addWithAi(rawUrls:string[],opts:AddOptions={}):Promise<AddResult>{
  const {supabase}=await session();
  return withWorkspaceOperation(supabase,"add",opts.operationId,()=>addInside(rawUrls,opts));
}
async function addInside(rawUrls:string[],opts:AddOptions):Promise<AddResult> {
  checkOperation();
  if (!Array.isArray(rawUrls) || rawUrls.length>MAX_ADD || rawUrls.some(u=>typeof u!=="string" || u.length>2000)
    || (opts.context?.length ?? 0)>5000 || (opts.extraTags?.length ?? 0)>10) return { error: "Add up to 10 valid links at a time." };
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "ai-add")) return { error: LIMIT_MESSAGE };

  const urls = new Map<string, URL>();
  for (const raw of rawUrls.slice(0, MAX_ADD)) { // D-227: at most 10 links per add
    const u = parseUrl(raw);
    if (u) urls.set(normalizeUrl(u), u);
  }
  const { data: dups } = await supabase.from("items").select("id,url_normalized").in("url_normalized", [...urls.keys()]);
  const dup = new Map((dups ?? []).map((d) => [d.url_normalized, d.id]));
  const skipped = [...urls].filter(([n]) => dup.has(n)).map(([n, u]) => ({ url: u.href, reason: "Already saved", duplicateId: dup.get(n) }));
  const fresh = [...urls].filter(([n]) => !dup.has(n)).map(([, u]) => u);
  if (!fresh.length) return { added: [], skipped };
  const capacity = await saveCapacity(supabase);
  if (capacity) return { error: capacity };
  for (let i=0; i<fresh.length; i++) if (!await sharedRateLimit(supabase,"preview")) return { error: LIMIT_MESSAGE };

  const previews = await Promise.all(fresh.map(getPreview));
  checkOperation();
  // One image for several links describes none of them reliably (D-171): no screenshot, no thumbnail for those.
  const repeated = repeatedImages(previews.map((p) => p.image));
  const images = previews.map((p) => (p.image && !repeated.has(p.image) ? p.image : null));
  const shots = await Promise.all(images.map(aiScreenshot));
  // shortcut: the AI and the guardrails see your first 400 tags (A–Z); past that, duplicates can slip in. Send the tags
  // most related to these links instead once a library grows that big.
  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400);
  const existing = (rows ?? []).map((r) => r.path);
  const pages = fresh.map((u, i) => ({ url: u.href, title: previews[i].title, description: previews[i].description.slice(0, 400), siteName: previews[i].siteName, text: previews[i].text.slice(0, 600) }));
  const context = (opts.context ?? "").slice(0, 500);
  const withImage = shots.flatMap((s, i) => (s ? [i] : []));
  const prompt = tagBatchPrompt(pages, existing, { examples: await recentExamples(supabase), context, withImage });
  const res = await runJson(supabase, TAG_SYSTEM, prompt, (raw) => withVisuals(raw, fresh.length, existing), { images: shots.filter((s) => s !== null), maxTokens: 8000 });
  checkOperation();
  const picked = res.ok ? res.value.tags : null;
  const visuals = res.ok ? res.value.visuals : [];
  const failure = !res.ok ? { reason: res.reason, error: res.message } : null;
  if (failure && (!opts.orphanIfAiDown || failure.reason === "not_connected")) return { aiError: failure };

  const added: Added[] = [];
  // Sequential: concurrent saves could hand two new root tags the same colour.
  for (const [i, u] of fresh.entries()) {
    if(currentOperation()?.signal.aborted)break;
    const p = previews[i];
    const tags = [...(opts.extraTags ?? []), ...(picked?.[i] ?? [])];
    // Your words become the note on the links you pasted, not on every component of a website.
    const note = opts.parentId ? undefined : context || undefined;
    // No AI tags (AI down, or it found none for this link): the catch-up tries once more later (D-311).
    let saved: Awaited<ReturnType<typeof saveItem>>;
    try { saved = await saveItem({ url: u.href, title: p.title, description: p.description, note, image: images[i], favicon: p.favicon, siteName: p.siteName, tags, source: opts.source ?? (opts.parentId ? "import" : "capture"), needsTag: !picked?.[i]?.length, visual: visuals[i] });
    } catch(error) {if(currentOperation()?.signal.aborted)break;throw error;}
    if (!("id" in saved)) {
      skipped.push({ url: u.href, reason: saved.error, duplicateId: saved.duplicateId });
      continue;
    }
    added.push({ id: saved.id, url: u.href, title: p.title, tags });
    if(currentOperation()?.signal.aborted)break;
    if (res.ok && picked) await supabase.from("tag_suggestions").insert({ item_id: saved.id, suggested: picked[i], model: res.model }); // final is filled when you edit the tags
    if (opts.parentId && opts.parentId !== saved.id) {
      const [source_id, target_id] = [opts.parentId, saved.id].sort(); // the table stores each pair once, smaller id first
      await supabase.from("item_links").insert({ source_id, target_id });
    }
  }
  return failure ? { added, skipped, aiDown: failure.error } : { added, skipped, switched: res.ok ? res.switched : undefined };
}

/** Tags plus the "visual" sentence per page (D-415); null when the tags are malformed. */
function withVisuals(raw: string, count: number, existing: string[]) {
  const tags = pickBatch(raw, count, existing);
  return tags && { tags, visuals: pickVisuals(raw, count) };
}

type Taggable = { id: string; url: string; title: string | null; description: string | null; site_name: string | null; thumb_path?: string | null; note?: string | null };

/** Tags existing links with one AI call (guardrails in pickBatch) and logs the suggestion. Returns the ids it tagged. */
async function tagExisting(supabase: Awaited<ReturnType<typeof createClient>>, items: Taggable[]): Promise<{ tagged: string[]; switched?: AiSwitch } | { aiError: { reason: AiReason; error: string } }> {
  if (!items.length) return { tagged: [] };
  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400); // shortcut: same 400-tag limit as addWithAi
  const existing = (rows ?? []).map((r) => r.path);
  const pages = items.map((i) => ({ url: i.url, title: i.title ?? i.url, description: (i.description ?? "").slice(0, 400), siteName: i.site_name ?? undefined, ...(i.note ? { designerSaid: i.note.slice(0, 300) } : {}) })); // your words when you saved it (D-157)
  // Already-saved links have our own stored thumbnail: show it to the AI too (D-153).
  const shots = await Promise.all(items.map((i) => aiScreenshot(i.thumb_path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/thumbs/${i.thumb_path}` : null)));
  const withImage = shots.flatMap((s, i) => (s ? [i] : []));
  const prompt = tagBatchPrompt(pages, existing, { examples: await recentExamples(supabase), withImage });
  const res = await runJson(supabase, TAG_SYSTEM, prompt, (raw) => withVisuals(raw, items.length, existing), { images: shots.filter((s) => s !== null), maxTokens: 8000 });
  checkOperation();
  if (!res.ok) return { aiError: { reason: res.reason, error: res.message } };
  const { tags: picked, visuals } = res.value;
  const tagged: string[] = [];
  for (const [i, item] of items.entries()) {
    if (visuals[i]) await supabase.from("items").update({ visual: visuals[i] }).eq("id", item.id);
    if (!picked[i].length || !("ok" in (await setItemTags(item.id, picked[i])))) continue;
    tagged.push(item.id);
    await supabase.from("tag_suggestions").upsert({ item_id: item.id, suggested: picked[i], final: null, model: res.model });
  }
  return { tagged, switched: res.switched };
}

/**
 * "Retag with AI" on one card (D-309): replaces its tags with the AI's picks, for links tagged by hand while the AI
 * was down. Returns the new tags; the card offers Undo with the old ones. Counts as one AI use.
 */
export async function retagWithAi(itemId: string, operationId?: string) {
  const {supabase}=await session();
  return withWorkspaceOperation(supabase,"retag",operationId,()=>retagInside(itemId));
}
async function retagInside(itemId: string): Promise<{ tags: string[]; switched?: AiSwitch } | Fail> {
  checkOperation();
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "ai-retag")) return { error: LIMIT_MESSAGE };
  const { data: item } = await supabase.from("items").select("id,url,title,description,site_name,thumb_path,note").eq("id", itemId).maybeSingle();
  if (!item) return { error: "That link is gone. Refresh and try again." };
  const res = await tagExisting(supabase, [item]);
  if ("aiError" in res) return { error: res.aiError.error };
  if (!res.tagged.length) return { error: "The AI couldn't find good tags for this one. Your tags are unchanged." };
  await supabase.from("items").update({ needs_tag: false }).eq("id", itemId);
  const { data: rows } = await supabase.from("item_tags").select("position,tags(path)").eq("item_id", itemId).order("position");
  return { tags: (rows ?? []).flatMap((r) => (r.tags ? [r.tags.path] : [])), switched: res.switched };
}

// shortcut: per-server-instance memory like rateLimit, so the 5-minute backoff isn't shared across Vercel instances;
// a missed backoff only costs one extra AI call.
const pendingFailedAt = new Map<string, number>();

/**
 * Tags links saved while the AI was down or found no tags (D-103, D-311), ADD_CHUNK at a time. Called when the workspace opens and when the device comes
 * back online; skips quietly while the AI has failed in the last 5 minutes, so a dead key isn't retried on every load.
 */
export async function tagPending(): Promise<{ tagged: number; remaining: boolean; switched?: AiSwitch }> {
  const { supabase, userId } = await session();
  const none = { tagged: 0, remaining: false };
  if (!userId) return none;
  const { data: items } = await supabase.from("items").select("id,url,title,description,site_name,thumb_path,note,item_tags(tag_id)").eq("needs_tag", true).limit(ADD_CHUNK);
  if (!items?.length) return none;
  // Any AI will do: your keys first, then Pandora AI (runAi decides). After a failure, wait before trying again.
  if (Date.now() - (pendingFailedAt.get(userId) ?? 0) < 5 * 60_000) return { tagged: 0, remaining: true };
  if (!await sharedRateLimit(supabase, "ai-pending")) return { tagged: 0, remaining: true };

  // Links you tagged by hand in the meantime keep your tags.
  const res = await tagExisting(supabase, items.filter((i) => !i.item_tags.length));
  if ("aiError" in res) { pendingFailedAt.set(userId, Date.now()); return { tagged: 0, remaining: true }; }
  pendingFailedAt.delete(userId);
  await supabase.from("items").update({ needs_tag: false }).in("id", items.map((i) => i.id));
  return { tagged: res.tagged.length, remaining: items.length === ADD_CHUNK, switched: res.switched };
}

/**
 * Re-tag library (D-108): tags up to ADD_CHUNK untagged links per call; never touches links that have tags.
 * `skip` holds ids the AI already passed over this run, so the client's loop ends instead of retrying them.
 * shortcut: finds orphans by loading every item's tag ids; use a SQL view once libraries reach thousands of links.
 */
export async function tagOrphans(skip: string[] = []): Promise<{ tagged: string[]; tried: string[]; remaining: number; switched?: AiSwitch } | { aiError: { reason: AiReason; error: string } } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!await sharedRateLimit(supabase, "ai-orphans")) return { error: LIMIT_MESSAGE };
  const { data } = await supabase.from("items").select("id,url,title,description,site_name,thumb_path,note,item_tags(tag_id)");
  const orphans = (data ?? []).filter((i) => !i.item_tags.length && !skip.includes(i.id));
  const batch = orphans.slice(0, ADD_CHUNK);
  const res = await tagExisting(supabase, batch);
  if ("aiError" in res) return res;
  return { tagged: res.tagged, tried: batch.map((i) => i.id), remaining: Math.max(0, orphans.length - ADD_CHUNK), switched: res.switched };
}

const SEARCH_LIMIT = 400; // shortcut: links shown to the AI per search; past this, a word-overlap prefilter picks them. Use embeddings when libraries get big.

/**
 * AI search (D-154): your AI reads the library itself (title, tags, site, date, a little description per link) and
 * returns only the links that meet every part of the request. Ids never leave the server; the model sees numbers.
 */
export async function smartSearch(query:string,operationId?:string):Promise<{ids:string[];reading:string;switched?:AiSwitch}|{error:string;cancelled?:true}> {
  const {supabase}=await session();
  return withWorkspaceOperation(supabase,"search",operationId,()=>searchInside(query));
}
async function searchInside(query:string):Promise<{ids:string[];reading:string;switched?:AiSwitch}|{error:string}> {
  checkOperation();
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const q = query.trim().slice(0, 300);
  if (!q) return { error: "Type what you're looking for first." };
  const { data,error } = await supabase.from("items").select("id,title,url,description,visual,colors,thumb_path,site_name,created_at,item_tags(position,tags(path))").order("created_at", { ascending: false }).limit(5000);
  if(error)return {error:"Couldn't read your library. Try again."};
  let links = (data ?? []).map((i) => ({
    id: i.id,
    title: i.title ?? i.url,
    host: i.site_name ?? new URL(i.url).hostname,
    added: i.created_at,
    description: i.description,
    visual: i.visual,
    colors: i.colors,
    thumb: i.thumb_path,
    colours: colourWords(i.colors, i.thumb_path),
    tags: [...i.item_tags].sort((a, b) => a.position - b.position).flatMap((t) => (t.tags ? [t.tags.path] : [])),
  }));
  if (!links.length) return { ids: [], reading: "Your library is empty." };
  const local=localSearch(links.map(link=>({...link,url:""})),q);
  if(local)return {ids:local,reading:"Found in your library without AI."};
  const cacheKey=createHash("sha256").update(JSON.stringify([q.toLowerCase().replace(/\s+/g," "),links,new Date().toISOString().slice(0,10)])).digest("hex");
  const cached=await supabase.rpc("get_search_cache",{p_key:cacheKey});
  const value=cached.data as {ids?:unknown;reading?:unknown}|null;
  if(value && Array.isArray(value.ids) && value.ids.every(id=>typeof id==="string" && links.some(link=>link.id===id)) && typeof value.reading==="string")return {ids:value.ids as string[],reading:value.reading};
  if (links.length > SEARCH_LIMIT) {
    const words = q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    const score = (l: (typeof links)[number]) => words.filter((w) => `${l.title} ${l.tags.join(" ")} ${l.description ?? ""} ${l.visual ?? ""} ${l.colours.join(" ")}`.toLowerCase().includes(w.slice(0, 5))).length;
    links = links.map((l) => [l, score(l)] as const).sort((a, b) => b[1] - a[1]).slice(0, SEARCH_LIMIT).map(([l]) => l); // stable: newest first among ties
  }
  const res = await runJson(supabase, SEARCH_SYSTEM, searchPrompt(q, links, new Date().toISOString().slice(0, 10)), (raw) => parseSearch(raw, links.length), { maxTokens: 6000 });
  checkOperation();
  if (!res.ok) return { error: `${res.message} The regular search still works.` };
  const result={ids:res.value.matches.map(n=>links[n].id),reading:res.value.reading};
  const operation=currentOperation();
  if(operation)try {await operation.admin.rpc("put_search_cache",{p_user:userId,p_key:cacheKey,p_result:result});} catch { /* A cache outage must not discard a completed answer. */ }
  return { ...result, switched: res.switched };
}
