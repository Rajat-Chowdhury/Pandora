"use server";

import { AI_MESSAGES, AiError, listModels, PROVIDERS, runAi, type AiReason, type Provider } from "@/lib/ai";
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
export async function addWithAi(rawUrls: string[], opts: { parentId?: string; extraTags?: string[]; orphanIfAiDown?: boolean } = {}): Promise<AddResult> {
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
  const pages = fresh.map((u, i) => ({ url: u.href, title: previews[i].title, description: previews[i].description.slice(0, 400), siteName: previews[i].siteName }));
  const res = await runAi(supabase, TAG_SYSTEM, tagBatchPrompt(pages, existing));
  const picked = res.ok ? pickBatch(res.text, fresh.length, existing) : null;
  const failure = !res.ok ? { reason: res.reason, error: res.message } : !picked ? { reason: "unavailable" as const, error: "Your AI's answer couldn't be used." } : null;
  if (failure && (!opts.orphanIfAiDown || failure.reason === "not_connected")) return { aiError: failure };

  const added: Added[] = [];
  // Sequential: concurrent saves could hand two new root tags the same colour.
  for (const [i, u] of fresh.entries()) {
    const p = previews[i];
    const tags = [...(opts.extraTags ?? []), ...(picked?.[i] ?? [])];
    const saved = await saveItem({ url: u.href, title: p.title, description: p.description, image: p.image, favicon: p.favicon, siteName: p.siteName, tags, needsTag: !!failure });
    if (!("id" in saved)) {
      skipped.push({ url: u.href, reason: saved.error, duplicateId: saved.duplicateId });
      continue;
    }
    added.push({ id: saved.id, url: u.href, title: p.title, tags });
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
  const untagged = items.filter((i) => !i.item_tags.length);
  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400);
  const existing = (rows ?? []).map((r) => r.path);
  const pages = untagged.map((i) => ({ url: i.url, title: i.title ?? i.url, description: (i.description ?? "").slice(0, 400), siteName: i.site_name ?? undefined }));
  const res = untagged.length ? await runAi(supabase, TAG_SYSTEM, tagBatchPrompt(pages, existing)) : null;
  if (res && !res.ok) return { tagged: 0, remaining: true };
  const picked = res?.ok ? pickBatch(res.text, untagged.length, existing) : [];
  if (!picked) return { tagged: 0, remaining: true };

  let tagged = 0;
  for (const [i, item] of untagged.entries()) if (picked[i].length && "ok" in (await setItemTags(item.id, picked[i]))) tagged++;
  await supabase.from("items").update({ needs_tag: false }).in("id", items.map((i) => i.id));
  return { tagged, remaining: items.length === ADD_CHUNK };
}

