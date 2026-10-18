"use server";

import { AI_MESSAGES, AiError, listModels, PROVIDERS, runAi, type AiReason, type Provider } from "@/lib/ai";
import { parseSmartFilter, SEARCH_SYSTEM, searchPrompt, type SmartFilter } from "@/lib/ai-search";
import { ADD_CHUNK, pickBatch, TAG_SYSTEM, tagBatchPrompt } from "@/lib/ai-tags";
import { getPreview } from "@/lib/link-preview";
import { rateLimit } from "@/lib/rate-limit";
import { safeFetch } from "@/lib/safe-fetch";
import { open, seal } from "@/lib/secret-box";
import { COMPONENT_SYSTEM, componentPrompt, isSiteIndex, pageLinks, pickComponents, siteCandidates, sitemapUrls } from "@/lib/site-links";
import { createClient } from "@/lib/supabase/server";
import { normalizeUrl, parseUrl } from "@/lib/url";
import { saveItem, setItemTags } from "./actions";

type Fail = { error: string };
export type AiStatus =
  | { connected: false }
  | { connected: true; provider: Provider; model: string | null; keyHint: string | null; status: "ok" | "error"; lastError: string | null; checkedAt: string | null };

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

/** What Settings shows. Never includes the key. */
export async function getAiStatus(): Promise<AiStatus> {
  const { supabase, userId } = await session();
  if (!userId) return { connected: false };
  const { data } = await supabase.from("ai_connections").select("provider,model,key_hint,status,last_error,checked_at").maybeSingle();
  if (!data) return { connected: false };
  return {
    connected: true,
    provider: data.provider as Provider,
    model: data.model,
    keyHint: data.key_hint,
    status: data.status as "ok" | "error",
    lastError: data.last_error,
    checkedAt: data.checked_at,
  };
}

/** Validates a key (by listing models, which is free), then stores it encrypted with the best default model. */
export async function connectWithKey(provider: string, rawKey: string): Promise<{ models: string[]; model: string } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-connect:${userId}`, 10, 60_000)) return { error: "Too many attempts. Wait a minute." };
  const key = rawKey.trim();
  if (!PROVIDERS.includes(provider as Provider) || key.length < 10 || key.length > 500 || /\s/.test(key)) {
    return { error: "That doesn't look like an API key." };
  }

  let models: string[];
  try {
    models = await listModels(provider as Provider, key);
  } catch (err) {
    return { error: err instanceof AiError ? err.message : AI_MESSAGES.unavailable };
  }
  if (!models.length) return { error: "This key works, but has no models that can tag links." };

  const { error } = await supabase.from("ai_connections").upsert({
    user_id: userId,
    provider,
    model: models[0],
    key_ciphertext: seal(key),
    key_hint: key.slice(-4),
    status: "ok",
    last_error: null,
    checked_at: new Date().toISOString(),
  });
  return error ? { error: "Couldn't save the connection. Try again." } : { models: models.slice(0, 200), model: models[0] };
}

/** Models the connected key can use (for the model picker). */
export async function listAiModels(): Promise<string[] | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const { data } = await supabase.from("ai_connections").select("provider,key_ciphertext").maybeSingle();
  if (!data) return { error: AI_MESSAGES.not_connected };
  try {
    return (await listModels(data.provider as Provider, open(data.key_ciphertext))).slice(0, 200);
  } catch (err) {
    return { error: err instanceof AiError ? err.message : AI_MESSAGES.unavailable };
  }
}

export async function setAiModel(model: string): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const m = model.trim();
  if (!m || m.length > 200) return { error: "Pick a model from the list." };
  const { error } = await supabase.from("ai_connections").update({ model: m }).eq("user_id", userId);
  return error ? { error: "Couldn't change the model. Try again." } : { ok: true };
}

/** Sends one tiny prompt on the user's own key (a fraction of a cent, or free) and records the result. */
export async function testAi(): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-test:${userId}`, 5, 60_000)) return { error: "Too many tests. Wait a minute." };
  const res = await runAi(supabase, "Reply with the single word OK.", "Are you there?");
  return res.ok ? { ok: true } : { error: res.message };
}

export async function disconnectAi(): Promise<{ ok: true } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  const { error } = await supabase.from("ai_connections").delete().eq("user_id", userId);
  return error ? { error: "Couldn't disconnect. Try again." } : { ok: true };
}

export type Added = { id: string; url: string; title: string; tags: string[] };
export type AddResult =
  | { added: Added[]; skipped: { url: string; reason: string; duplicateId?: string }[]; aiDown?: string }
  | { aiError: { reason: AiReason; error: string } }
  | Fail;

/**
 * Auto-add (D-102): previews up to ADD_CHUNK links, tags them all with one call to the user's AI (guardrails in
 * pickBatch), saves them and links each to `parentId` (a website's own node, D-100). If the AI fails, nothing is saved,
 * unless `orphanIfAiDown`: then they're saved untagged and tagged later by `tagPending` (D-103).
 * shortcut: tags from title/description only, no page-text scrub; add it if tags miss the mark.
 */
export async function addWithAi(rawUrls: string[], opts: { parentId?: string; extraTags?: string[]; orphanIfAiDown?: boolean; /** What you typed around the links (D-121). */ context?: string } = {}): Promise<AddResult> {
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
  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400);
  const existing = (rows ?? []).map((r) => r.path);
  const pages = fresh.map((u, i) => ({ url: u.href, title: previews[i].title, description: previews[i].description.slice(0, 400), siteName: previews[i].siteName, text: previews[i].text.slice(0, 600) }));
  const context = (opts.context ?? "").slice(0, 500);
  const res = await runAi(supabase, TAG_SYSTEM, tagBatchPrompt(pages, existing, await recentExamples(supabase), context));
  const picked = res.ok ? pickBatch(res.text, fresh.length, existing) : null;
  const failure = !res.ok ? { reason: res.reason, error: res.message } : !picked ? { reason: "unavailable" as const, error: "Your AI's answer couldn't be used." } : null;
  if (failure && (!opts.orphanIfAiDown || failure.reason === "not_connected")) return { aiError: failure };

  const added: Added[] = [];
  // Sequential: concurrent saves could hand two new root tags the same colour.
  for (const [i, u] of fresh.entries()) {
    const p = previews[i];
    const tags = [...(opts.extraTags ?? []), ...(picked?.[i] ?? [])];
    // Your words become the note on the links you pasted, not on every component of a website.
    const note = opts.parentId ? undefined : context || undefined;
    const saved = await saveItem({ url: u.href, title: p.title, description: p.description, note, image: p.image, favicon: p.favicon, siteName: p.siteName, tags, needsTag: !!failure });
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
  return failure ? { added, skipped, aiDown: failure.error } : { added, skipped };
}

const MAX_CANDIDATES = 1500; // shortcut: pages shown to the AI; raise (or page through) for giant sitemaps
const MAX_COMPONENTS = 300; // shortcut: safety ceiling per website; "all components" in practice, raise if a library is bigger

/**
 * A website's component pages (D-100), for "paste a whole library": its own links plus its sitemap, filtered to the same
 * site, then the user's AI picks the pages that are single components. Deep links aren't libraries: empty list.
 */
export async function discoverComponents(raw: string): Promise<{ components: string[] } | { aiError: { reason: AiReason; error: string } } | Fail> {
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
  const res = await runAi(supabase, COMPONENT_SYSTEM, componentPrompt(url.href, candidates), 8000);
  if (!res.ok) return { aiError: { reason: res.reason, error: res.message } };
  const components = pickComponents(res.text, candidates);
  return components ? { components: components.slice(0, MAX_COMPONENTS) } : { aiError: { reason: "unavailable", error: "Your AI's answer couldn't be used." } };
}

type Taggable = { id: string; url: string; title: string | null; description: string | null; site_name: string | null };

/** Tags existing links with one AI call (guardrails in pickBatch) and logs the suggestion. Returns the ids it tagged. */
async function tagExisting(supabase: Awaited<ReturnType<typeof createClient>>, items: Taggable[]): Promise<{ tagged: string[] } | { aiError: { reason: AiReason; error: string } }> {
  if (!items.length) return { tagged: [] };
  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400);
  const existing = (rows ?? []).map((r) => r.path);
  const pages = items.map((i) => ({ url: i.url, title: i.title ?? i.url, description: (i.description ?? "").slice(0, 400), siteName: i.site_name ?? undefined }));
  const res = await runAi(supabase, TAG_SYSTEM, tagBatchPrompt(pages, existing, await recentExamples(supabase)));
  if (!res.ok) return { aiError: { reason: res.reason, error: res.message } };
  const picked = pickBatch(res.text, items.length, existing);
  if (!picked) return { aiError: { reason: "unavailable", error: "Your AI's answer couldn't be used." } };
  const tagged: string[] = [];
  for (const [i, item] of items.entries()) {
    if (!picked[i].length || !("ok" in (await setItemTags(item.id, picked[i])))) continue;
    tagged.push(item.id);
    await supabase.from("tag_suggestions").upsert({ item_id: item.id, suggested: picked[i], final: null, model: res.model });
  }
  return { tagged };
}

/**
 * Tags links saved while the AI was down (D-103), 10 at a time. Called when the workspace opens and when the device comes
 * back online; skips quietly while the AI has failed in the last 5 minutes, so a dead key isn't retried on every load.
 */
export async function tagPending(): Promise<{ tagged: number; remaining: boolean }> {
  const { supabase, userId } = await session();
  const none = { tagged: 0, remaining: false };
  if (!userId) return none;
  const { data: items } = await supabase.from("items").select("id,url,title,description,site_name,item_tags(tag_id)").eq("needs_tag", true).limit(ADD_CHUNK);
  if (!items?.length) return none;
  const { data: conn } = await supabase.from("ai_connections").select("status,checked_at").maybeSingle();
  if (!conn || (conn.status === "error" && Date.now() - Date.parse(conn.checked_at ?? "") < 5 * 60_000)) return { tagged: 0, remaining: true };
  if (!rateLimit(`ai-pending:${userId}`, 6, 60_000)) return { tagged: 0, remaining: true };

  // Links you tagged by hand in the meantime keep your tags.
  const res = await tagExisting(supabase, items.filter((i) => !i.item_tags.length));
  if ("aiError" in res) return { tagged: 0, remaining: true };
  await supabase.from("items").update({ needs_tag: false }).in("id", items.map((i) => i.id));
  return { tagged: res.tagged.length, remaining: items.length === ADD_CHUNK };
}

/**
 * Re-tag library (D-108): tags up to ADD_CHUNK untagged links per call; never touches links that have tags.
 * `skip` holds ids the AI already passed over this run, so the client's loop ends instead of retrying them.
 * shortcut: finds orphans by loading every item's tag ids; use a SQL view once libraries reach thousands of links.
 */
export async function tagOrphans(skip: string[] = []): Promise<{ tagged: string[]; tried: string[]; remaining: number } | { aiError: { reason: AiReason; error: string } } | Fail> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-orphans:${userId}`, 20, 60_000)) return { error: "Too many at once. Wait a minute." };
  const { data } = await supabase.from("items").select("id,url,title,description,site_name,item_tags(tag_id)");
  const orphans = (data ?? []).filter((i) => !i.item_tags.length && !skip.includes(i.id));
  const batch = orphans.slice(0, ADD_CHUNK);
  const res = await tagExisting(supabase, batch);
  if ("aiError" in res) return res;
  return { tagged: res.tagged, tried: batch.map((i) => i.id), remaining: Math.max(0, orphans.length - ADD_CHUNK) };
}

/** Smart search (D-107): your AI turns a plain-language query into tag, word, site and date filters over your library. */
export async function smartSearch(query: string): Promise<{ filter: SmartFilter } | { error: string }> {
  const { supabase, userId } = await session();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-search:${userId}`, 10, 60_000)) return { error: "Too many AI searches at once. Wait a minute." };
  const q = query.trim().slice(0, 300);
  if (!q) return { error: "Type what you're looking for first." };
  const [{ data: tags }, { data: sites }] = await Promise.all([
    supabase.from("tags").select("path").order("path").limit(400),
    supabase.from("items").select("site_name").not("site_name", "is", null).limit(1000),
  ]);
  const paths = (tags ?? []).map((t) => t.path);
  const hosts = [...new Set((sites ?? []).map((s) => s.site_name!))].slice(0, 100);
  const res = await runAi(supabase, SEARCH_SYSTEM, searchPrompt(q, paths, hosts, new Date().toISOString().slice(0, 10)));
  if (!res.ok) return { error: res.message };
  const filter = parseSmartFilter(res.text, paths);
  return filter ? { filter } : { error: "Your AI's answer couldn't be used. The fuzzy search still works." };
}
