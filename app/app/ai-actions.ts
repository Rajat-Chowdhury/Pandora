"use server";

import { AI_MESSAGES, AiError, listModels, PROVIDERS, runAi, type AiReason, type Provider } from "@/lib/ai";
import { pickTags, TAG_SYSTEM, tagPrompt } from "@/lib/ai-tags";
import { rateLimit } from "@/lib/rate-limit";
import { open, seal } from "@/lib/secret-box";
import { createClient } from "@/lib/supabase/server";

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

/**
 * Auto-tag (7b, D-74): the user's own AI proposes tags for a previewed link; guardrails decide. Never blocks saving:
 * any failure comes back as a reason, and the Add dialog stays manual.
 * shortcut: uses the preview's title/description only, no page-text scrub yet; add the scrub if accuracy is short of §8.
 */
export async function suggestTags(page: { url: string; title: string; description?: string; siteName?: string }): Promise<{ tags: string[] } | { reason: AiReason; error: string }> {
  const { supabase, userId } = await session();
  if (!userId) return { reason: "not_connected", error: "Your session expired. Sign in again." };
  if (!rateLimit(`ai-tag:${userId}`, 30, 60_000)) return { reason: "quota", error: "Too many AI requests at once. Tag this one by hand." };

  const { data: rows } = await supabase.from("tags").select("path").order("path").limit(400);
  const existing = (rows ?? []).map((r) => r.path);
  const clip = (s: string | undefined, n: number) => (s ?? "").slice(0, n);
  const prompt = tagPrompt({ url: clip(page.url, 500), title: clip(page.title, 300), description: clip(page.description, 600), siteName: clip(page.siteName, 120) }, existing);

  const res = await runAi(supabase, TAG_SYSTEM, prompt);
  if (!res.ok) return { reason: res.reason, error: res.message };
  const tags = pickTags(res.text, existing);
  return tags ? { tags } : { reason: "unavailable", error: "Your AI's answer couldn't be used. Tag this one by hand." };
}
