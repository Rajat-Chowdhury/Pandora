"use server";

import { AI_MESSAGES, AiError, listModels, PROVIDERS, runAi, runJson, type AiReason, type AiSwitch, type Provider } from "@/lib/ai";
import { parseSearch, SEARCH_SYSTEM, searchPrompt } from "@/lib/ai-search";
import { ADD_CHUNK, checkApproved, pickBatch, pickPlan, planPrompt, TAG_SYSTEM, tagBatchPrompt } from "@/lib/ai-tags";
import { aiScreenshot, getPreview } from "@/lib/link-preview";
import { rateLimit } from "@/lib/rate-limit";
import { validAiOrder } from "@/lib/ai-order";
import { safeFetch } from "@/lib/safe-fetch";
import { open, seal } from "@/lib/secret-box";
import { COMPONENT_SYSTEM, componentPrompt, isSiteIndex, pageLinks, pickComponents, siteCandidates, sitemapUrls } from "@/lib/site-links";
import { createClient } from "@/lib/supabase/server";
import { normalizeUrl, parseUrl, repeatedImages } from "@/lib/url";
import { saveItem, setItemTags } from "./actions";

type Fail = { error: string };
export type AiConnection = { provider: Provider; model: string | null; keyHint: string | null; status: "ok" | "error"; lastError: string | null; checkedAt: string | null };
/** `status` is "ok" when any connection works: Pandora falls through to it (D-178). */
export type AiStatus = { connected: false } | { connected: true; status: "ok" | "error"; connections: AiConnection[] };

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

/** What Settings shows, in fallback order. Never includes the key. */
export async function getAiStatus(): Promise<AiStatus> {
  const { supabase, userId } = await session();
  if (!userId) return { connected: false };
  const { data } = await supabase.from("ai_connections").select("provider,model,key_hint,status,last_error,checked_at").order("position");
  if (!data?.length) return { connected: false };
  const connections = data.map((c) => ({ provider: c.provider as Provider, model: c.model, keyHint: c.key_hint, status: c.status as "ok" | "error", lastError: c.last_error, checkedAt: c.checked_at }));
  return { connected: true, status: connections.some((c) => c.status === "ok") ? "ok" : "error", connections };
}

/**
 * Validates a key (by listing models, which is free), then stores it encrypted (D-70) with the best default model.
 * One connection per provider: a new provider joins the end of the fallback order; a provider you reconnect keeps its place.
 */
export async function connectWithKey(rawProvider: string, rawKey: string): Promise<{ models: string[]; model: string } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-connect:${userId}`, 10, 60_000)) return { error: "Too many attempts. Wait a minute." };
  const provider = asProvider(rawProvider);
  const key = typeof rawKey === "string" ? rawKey.trim() : "";
  if (!provider || key.length < 10 || key.length > 500 || /\s/.test(key)) return { error: "That doesn't look like an API key." };

  let models: string[];
  try {
    models = await listModels(provider, key);
  } catch (err) {
    return { error: err instanceof AiError ? err.message : AI_MESSAGES.unavailable };
  }
  if (!models.length) return { error: "This key works, but has no models that can tag links." };

  const { data: rows } = await supabase.from("ai_connections").select("provider,position");
  const mine = rows?.find((r) => r.provider === provider);
  const position = mine ? mine.position : Math.max(-1, ...(rows ?? []).map((r) => r.position)) + 1;
  const { error } = await supabase.from("ai_connections").upsert(
    { user_id: userId, provider, position, model: models[0], key_ciphertext: seal(key), key_hint: key.slice(-4), status: "ok", last_error: null, checked_at: new Date().toISOString() },
    { onConflict: "user_id,provider" },
  );
  return error ? { error: "Couldn't save the connection. Try again." } : { models: models.slice(0, 200), model: models[0] };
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
  if (!rateLimit(`ai-test:${userId}`, 5, 60_000)) return { error: "Too many tests. Wait a minute." };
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

/** Moves a connection one place earlier in the fallback order, or to the top with `first` (the switch notice, D-185). */
export async function moveAiUp(rawProvider: string, first = false): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const provider = asProvider(rawProvider);
  const { data } = await supabase.from("ai_connections").select("provider").order("position");
  const order = (data ?? []).map((r) => r.provider);
  const i = provider ? order.indexOf(provider) : -1;
  if (i === 0 && first === true) return { ok: true }; // already first
  if (i < 1) return { error: "Couldn't reorder. Try again." };
  order.splice(i, 1);
  order.splice(first === true ? 0 : i - 1, 0, provider!);
  const results = await Promise.all(order.map((p, position) => supabase.from("ai_connections").update({ position }).eq("user_id", userId).eq("provider", p)));
  return results.some((r) => r.error) ? { error: "Couldn't reorder. Try again." } : { ok: true };
}

/** Save the order chosen with the Settings drag handles. Keys and models are untouched. */
export async function reorderAiConnections(rawOrder: unknown): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const { data, error } = await supabase.from("ai_connections").select("provider").eq("user_id", userId).order("position");
  const previous = (data ?? []).map((row) => row.provider);
  if (error || !validAiOrder(rawOrder, previous)) return { error: "Your connections changed. Reopen Settings and try again." };
  // shortcut: writes are separate for this five-row list; use an atomic RPC if concurrent priority editing is supported.
  const write = (order: string[]) => Promise.all(order.map((provider, position) => supabase.from("ai_connections").update({ position }).eq("user_id", userId).eq("provider", provider)));
  const results = await write(rawOrder);
  if (results.some((result) => result.error)) {
    await write(previous);
    return { error: "Couldn't save the order. Try again." };
  }
  return { ok: true };
}

export type Added = { id: string; url: string; title: string; tags: string[] };
export type AddResult =
  | { added: Added[]; skipped: { url: string; reason: string; duplicateId?: string }[]; aiDown?: string; switched?: AiSwitch }
  | { aiError: { reason: AiReason; error: string } }
  | Fail;

/**
 * Auto-add (D-102): previews up to ADD_CHUNK links, tags them all with one call to the user's AI (guardrails in
 * pickBatch), saves them and links each to `parentId` (a website's own node, D-100). If the AI fails, nothing is saved,
 * unless `orphanIfAiDown`: then they're saved untagged and tagged later by `tagPending` (D-103).
 * shortcut: tags from title/description only, no page-text scrub; add it if tags miss the mark.
 */
export async function addWithAi(rawUrls: string[], opts: { parentId?: string; extraTags?: string[]; orphanIfAiDown?: boolean; /** What you typed around the links (D-121). */ context?: string; /** New tags planned for this import (planImportTags, D-153). */ approved?: string[] } = {}): Promise<AddResult> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-add:${userId}`, 30, 60_000)) return { error: "Too many links at once. Wait a minute." };

  const urls = new Map<string, URL>();
  for (const raw of rawUrls.slice(0, ADD_CHUNK)) {
    const u = parseUrl(raw);
    if (u) urls.set(normalizeUrl(u), u);
  }
  const { data: dups } = await supabase.from("items").select("id,url_normalized").in("url_normalized", [...urls.keys()]);
  const dup = new Map((dups ?? []).map((d) => [d.url_normalized, d.id]));
  const skipped = [...urls].filter(([n]) => dup.has(n)).map(([n, u]) => ({ url: u.href, reason: "Already saved", duplicateId: dup.get(n) }));
  const fresh = [...urls].filter(([n]) => !dup.has(n)).map(([, u]) => u);
  if (!fresh.length) return { added: [], skipped };

  const previews = await Promise.all(fresh.map(getPreview));
  // One image for several links describes none of them reliably (D-171): no screenshot, no thumbnail for those.
  const repeated = repeatedImages(previews.map((p) => p.image));
  const images = previews.map((p) => (p.image && !repeated.has(p.image) ? p.image : null));
  const shots = await Promise.all(images.map(aiScreenshot));
  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400);
  const existing = (rows ?? []).map((r) => r.path);
  const approved = checkApproved(opts.approved, existing); // came through the browser: re-checked
  const pages = fresh.map((u, i) => ({ url: u.href, title: previews[i].title, description: previews[i].description.slice(0, 400), siteName: previews[i].siteName, text: previews[i].text.slice(0, 600) }));
  const context = (opts.context ?? "").slice(0, 500);
  const withImage = shots.flatMap((s, i) => (s ? [i] : []));
  const prompt = tagBatchPrompt(pages, existing, { examples: await recentExamples(supabase), context, approved, withImage });
  const res = await runJson(supabase, TAG_SYSTEM, prompt, (raw) => pickBatch(raw, fresh.length, existing, approved), { images: shots.filter((s) => s !== null), maxTokens: 8000 });
  const picked = res.ok ? res.value : null;
  const failure = !res.ok ? { reason: res.reason, error: res.message } : null;
  if (failure && (!opts.orphanIfAiDown || failure.reason === "not_connected")) return { aiError: failure };

  const added: Added[] = [];
  // Sequential: concurrent saves could hand two new root tags the same colour.
  for (const [i, u] of fresh.entries()) {
    const p = previews[i];
    const tags = [...(opts.extraTags ?? []), ...(picked?.[i] ?? [])];
    // Your words become the note on the links you pasted, not on every component of a website.
    const note = opts.parentId ? undefined : context || undefined;
    const saved = await saveItem({ url: u.href, title: p.title, description: p.description, note, image: images[i], favicon: p.favicon, siteName: p.siteName, tags, needsTag: !!failure });
    if (!("id" in saved)) {
      skipped.push({ url: u.href, reason: saved.error, duplicateId: saved.duplicateId });
      continue;
    }
    added.push({ id: saved.id, url: u.href, title: p.title, tags });
    if (res.ok && picked) await supabase.from("tag_suggestions").insert({ item_id: saved.id, suggested: picked[i], model: res.model }); // final is filled when you edit the tags
    if (opts.parentId && opts.parentId !== saved.id) {
      const [source_id, target_id] = [opts.parentId, saved.id].sort(); // the table stores each pair once, smaller id first
      await supabase.from("item_links").insert({ source_id, target_id });
    }
  }
  return failure ? { added, skipped, aiDown: failure.error } : { added, skipped, switched: res.ok ? res.switched : undefined };
}

/**
 * Before a bulk import (D-153): one call sees every link at once and proposes the few new category tags the whole set
 * needs (planBudget). The batches then use existing tags plus only these, so a 100-component website adds a handful of
 * well-named branches instead of a hundred near-duplicates.
 */
export async function planImportTags(rawUrls: string[], context = ""): Promise<{ approved: string[]; switched?: AiSwitch } | { aiError: { reason: AiReason; error: string } } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-plan:${userId}`, 10, 60_000)) return { error: "Too many imports at once. Wait a minute." };
  const links = rawUrls.slice(0, 400).flatMap((u) => (parseUrl(u) ? [{ url: parseUrl(u)!.href }] : []));
  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400);
  const existing = (rows ?? []).map((r) => r.path);
  const res = await runJson(supabase, TAG_SYSTEM, planPrompt(links, existing, context.slice(0, 500)), (raw) => pickPlan(raw, existing, links.length), { maxTokens: 4000 });
  return res.ok ? { approved: res.value, switched: res.switched } : { aiError: { reason: res.reason, error: res.message } };
}

const MAX_CANDIDATES = 1500; // shortcut: pages shown to the AI; raise (or page through) for giant sitemaps
const MAX_COMPONENTS = 300; // shortcut: safety ceiling per website; "all components" in practice, raise if a library is bigger

/**
 * A website's component pages (D-100), for "paste a whole library": its own links plus its sitemap, filtered to the same
 * site, then the user's AI picks the pages that are single components. Deep links aren't libraries: empty list.
 */
export async function discoverComponents(raw: string): Promise<{ components: string[]; switched?: AiSwitch } | { aiError: { reason: AiReason; error: string } } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-discover:${userId}`, 10, 60_000)) return { error: "Too many websites at once. Wait a minute." };
  const url = parseUrl(raw);
  if (!url) return { error: "That doesn't look like a web link." };
  if (!isSiteIndex(url)) return { components: [] };

  const text = (path: string, accept: string) =>
    safeFetch(new URL(path, url).href, { accept, maxBytes: 5_000_000, timeoutMs: 8000 })
      .then((r) => r.body.toString("utf8"))
      .catch(() => "");
  const [html, sitemap] = await Promise.all([text(url.href, "text/html"), text("/sitemap.xml", "application/xml,text/xml")]);
  let locs = sitemapUrls(sitemap);
  const children = locs.filter((l) => /\.xml$/i.test(l)).slice(0, 5); // a sitemap index points at more sitemaps
  if (children.length) locs = [...locs, ...(await Promise.all(children.map((c) => text(c, "application/xml,text/xml")))).flatMap(sitemapUrls)];

  const candidates = siteCandidates(url, [...pageLinks(html), ...locs]).slice(0, MAX_CANDIDATES);
  if (candidates.length < 2) return { components: [] };
  const res = await runAi(supabase, COMPONENT_SYSTEM, componentPrompt(url.href, candidates), { maxTokens: 16000, json: true });
  if (!res.ok) return { aiError: { reason: res.reason, error: res.message } };
  const components = pickComponents(res.text, candidates);
  return components ? { components: components.slice(0, MAX_COMPONENTS), switched: res.switched } : { aiError: { reason: "unavailable", error: "Your AI's answer couldn't be used." } };
}

type Taggable = { id: string; url: string; title: string | null; description: string | null; site_name: string | null; thumb_path?: string | null; note?: string | null };

/** Tags existing links with one AI call (guardrails in pickBatch) and logs the suggestion. Returns the ids it tagged. */
async function tagExisting(supabase: Awaited<ReturnType<typeof createClient>>, items: Taggable[]): Promise<{ tagged: string[]; switched?: AiSwitch } | { aiError: { reason: AiReason; error: string } }> {
  if (!items.length) return { tagged: [] };
  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400);
  const existing = (rows ?? []).map((r) => r.path);
  const pages = items.map((i) => ({ url: i.url, title: i.title ?? i.url, description: (i.description ?? "").slice(0, 400), siteName: i.site_name ?? undefined, ...(i.note ? { designerSaid: i.note.slice(0, 300) } : {}) })); // your words when you saved it (D-157)
  // Already-saved links have our own stored thumbnail: show it to the AI too (D-153).
  const shots = await Promise.all(items.map((i) => aiScreenshot(i.thumb_path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/thumbs/${i.thumb_path}` : null)));
  const withImage = shots.flatMap((s, i) => (s ? [i] : []));
  const prompt = tagBatchPrompt(pages, existing, { examples: await recentExamples(supabase), withImage });
  const res = await runJson(supabase, TAG_SYSTEM, prompt, (raw) => pickBatch(raw, items.length, existing), { images: shots.filter((s) => s !== null), maxTokens: 8000 });
  if (!res.ok) return { aiError: { reason: res.reason, error: res.message } };
  const picked = res.value;
  const tagged: string[] = [];
  for (const [i, item] of items.entries()) {
    if (!picked[i].length || !("ok" in (await setItemTags(item.id, picked[i])))) continue;
    tagged.push(item.id);
    await supabase.from("tag_suggestions").upsert({ item_id: item.id, suggested: picked[i], final: null, model: res.model });
  }
  return { tagged, switched: res.switched };
}

/**
 * Tags links saved while the AI was down (D-103), 10 at a time. Called when the workspace opens and when the device comes
 * back online; skips quietly while the AI has failed in the last 5 minutes, so a dead key isn't retried on every load.
 */
export async function tagPending(): Promise<{ tagged: number; remaining: boolean; switched?: AiSwitch }> {
  const { supabase, userId } = await session();
  const none = { tagged: 0, remaining: false };
  if (!userId) return none;
  const { data: items } = await supabase.from("items").select("id,url,title,description,site_name,thumb_path,note,item_tags(tag_id)").eq("needs_tag", true).limit(ADD_CHUNK);
  if (!items?.length) return none;
  const { data: conn } = await supabase.from("ai_connections").select("status,checked_at").maybeSingle();
  if (!conn || (conn.status === "error" && Date.now() - Date.parse(conn.checked_at ?? "") < 5 * 60_000)) return { tagged: 0, remaining: true };
  if (!rateLimit(`ai-pending:${userId}`, 6, 60_000)) return { tagged: 0, remaining: true };

  // Links you tagged by hand in the meantime keep your tags.
  const res = await tagExisting(supabase, items.filter((i) => !i.item_tags.length));
  if ("aiError" in res) return { tagged: 0, remaining: true };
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
  if (!rateLimit(`ai-orphans:${userId}`, 20, 60_000)) return { error: "Too many at once. Wait a minute." };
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
export async function smartSearch(query: string): Promise<{ ids: string[]; reading: string; switched?: AiSwitch } | { error: string }> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-search:${userId}`, 10, 60_000)) return { error: "Too many AI searches at once. Wait a minute." };
  const q = query.trim().slice(0, 300);
  if (!q) return { error: "Type what you're looking for first." };
  const { data } = await supabase.from("items").select("id,title,url,description,site_name,created_at,item_tags(position,tags(path))").order("created_at", { ascending: false }).limit(5000);
  let links = (data ?? []).map((i) => ({
    id: i.id,
    title: i.title ?? i.url,
    host: i.site_name ?? new URL(i.url).hostname,
    added: i.created_at,
    description: i.description,
    tags: [...i.item_tags].sort((a, b) => a.position - b.position).flatMap((t) => (t.tags ? [t.tags.path] : [])),
  }));
  if (!links.length) return { ids: [], reading: "Your library is empty." };
  if (links.length > SEARCH_LIMIT) {
    const words = q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    const score = (l: (typeof links)[number]) => words.filter((w) => `${l.title} ${l.tags.join(" ")} ${l.description ?? ""}`.toLowerCase().includes(w.slice(0, 5))).length;
    links = links.map((l) => [l, score(l)] as const).sort((a, b) => b[1] - a[1]).slice(0, SEARCH_LIMIT).map(([l]) => l); // stable: newest first among ties
  }
  const res = await runJson(supabase, SEARCH_SYSTEM, searchPrompt(q, links, new Date().toISOString().slice(0, 10)), (raw) => parseSearch(raw, links.length), { maxTokens: 6000 });
  if (!res.ok) return { error: `${res.message} The regular search still works.` };
  return { ids: res.value.matches.map((n) => links[n].id), reading: res.value.reading, switched: res.switched };
}
