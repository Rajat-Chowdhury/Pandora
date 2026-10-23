import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { open } from "./secret-box";
import { SHARED_DAILY_CALLS } from "./ai-usage";
import { withAiWork } from "./ai-work";
import { currentOperation, checkOperation, operationSignal } from "./workspace-operation";

// Pandora AI (D-279): everyone gets free shared AI through one OmniRoute gateway that pools free-tier providers and
// falls through them as quotas run out; a direct OpenRouter key backs it up. Users may still bring their own keys
// (explicitly selected, outside the shared budget). Pandora pays for nothing (D-69). Any failure means "do it by hand".

export const PROVIDERS = ["openrouter", "gemini", "openai", "anthropic", "groq"] as const;
export type Provider = (typeof PROVIDERS)[number];
export type AiReason = "not_connected" | "auth" | "quota" | "model" | "unavailable";
/** Set when a provider failed and a later one answered (D-185): the workspace tells you above the search box. */
export type AiSwitch = { from: Provider; to: Provider; reason: AiReason };
export type AiResult = { ok: true; text: string; model: string; switched?: AiSwitch } | { ok: false; reason: AiReason; message: string };

// Shared by adding and searching, so no "tag it by hand": each flow shows its own fallback.
export const AI_MESSAGES: Record<AiReason, string> = {
  not_connected: "No AI connected. Connect one in Settings.",
  auth: "Your AI key was rejected. Reconnect it in Settings.",
  quota: "Your selected AI is out of credits or rate-limited. Select another AI in Settings, or continue manually.",
  model: "The selected AI model isn't available. Pick another in Settings.",
  unavailable: "Your AI isn't responding right now. Try again in a minute.",
};

/** Shared AI per user per day (D-279): fair use of the free pool, so one person or script can't drain it for everyone. */
export { SHARED_DAILY_CALLS };
const SHARED_SPENT = "Pandora AI usage has run out for today. Select another AI in Settings, or continue manually.";
/** Pandora AI is on when the server has its gateway configured; the key lives only in server env vars. */
export const sharedAiEnabled = () => Boolean(process.env.OMNIROUTE_URL && process.env.OMNIROUTE_KEY);

export class AiError extends Error {
  constructor(readonly reason: AiReason) {
    super(AI_MESSAGES[reason]);
  }
}

/** HTTP status from any provider → what the user should do about it. */
export function classify(status: number | undefined): AiReason {
  if (status === 401 || status === 403) return "auth";
  if (status === 402 || status === 429) return "quota";
  if (status === 400 || status === 404) return "model";
  return "unavailable";
}

const TIMEOUT = 20_000;

/** Anything that could be a key or token (24+ key-like characters in a row) becomes [redacted]. */
export const redact = (text: string) => text.replace(/[A-Za-z0-9_\-]{24,}/g, "[redacted]");

async function call(url: string, init: RequestInit, timeout = TIMEOUT) {
  let res: Response;
  try {
    checkOperation();
    res = await fetch(url, { ...init, signal: operationSignal(timeout) });
    // A provider's 5xx ("high demand", overloaded) is usually over in a second or two: one retry, like the Anthropic SDK's.
    if (res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1500));
      checkOperation();
      res = await fetch(url, { ...init, signal: operationSignal(timeout) });
    }
  } catch (err) {
    console.warn(`AI call failed: ${new URL(url).host}`, err instanceof Error ? err.name : err); // network error or timeout
    throw new AiError("unavailable");
  }
  if (!res.ok) {
    // The provider's own reason, server-side only: "unavailable" alone can't be diagnosed. Long token-like runs are
    // redacted, so a provider that echoes (part of) a key into its error never puts it in our logs.
    console.warn(`AI call ${res.status}: ${new URL(url).host}`, redact(await res.text().catch(() => "")).slice(0, 800));
    throw new AiError(classify(res.status));
  }
  return res.json();
}

const bearer = (key: string) => ({ authorization: `Bearer ${key}`, "content-type": "application/json" });
const anthropic = (key: string, timeout = TIMEOUT) => new Anthropic({ apiKey: key, timeout, maxRetries: 1 });
const anthropicFail = (err: unknown): never => {
  throw new AiError(err instanceof Anthropic.APIError ? classify(err.status) : "unavailable");
};

// shortcut: curated stable text models (official catalogues, 2026-10-22); refresh when providers promote or retire models.
const CURRENT_MODELS = {
  gemini: ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite", "gemini-4-argon"],
  openai: ["gpt-6-luna", "gpt-6.1-sol", "gpt-6-astra"],
  groq: ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
  anthropic: ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-1"],
};
const currentModels = (provider: keyof typeof CURRENT_MODELS, available: string[]) => CURRENT_MODELS[provider].filter(id => available.includes(id));

/** Current stable tagging/search models intersected with the provider catalogue; listing does not prove remaining quota. */
export async function listModels(provider: Provider, key: string): Promise<string[]> {
  if (provider === "openrouter") {
    await call("https://openrouter.ai/api/v1/key", { headers: bearer(key) }); // validates the key
    const { data } = (await call("https://openrouter.ai/api/v1/models/user", { headers: bearer(key) })) as { data: { id: string; expiration_date?: string | null; pricing?: { prompt?: string } }[] };
    const current = new Set([
      ...CURRENT_MODELS.gemini.map(id => `google/${id}`),
      ...CURRENT_MODELS.openai.map(id => `openai/${id}`),
      ...CURRENT_MODELS.anthropic.map(id => `anthropic/${id.replace(/(\d)-(\d)$/, "$1.$2")}`),
      "openai/gpt-oss-20b", "openai/gpt-oss-120b",
    ]);
    const models = data.filter(m => !m.expiration_date && current.has(m.id.replace(/:free$/, "")));
    const free = (m: { id: string; pricing?: { prompt?: string } }) => m.id.endsWith(":free") || m.pricing?.prompt === "0";
    return [...models.filter(free), ...models.filter((m) => !free(m))].map((m) => m.id);
  }
  if (provider === "openai") {
    const { data } = (await call("https://api.openai.com/v1/models", { headers: bearer(key) })) as { data: { id: string }[] };
    return currentModels("openai", data.map(m => m.id));
  }
  if (provider === "groq") {
    const { data } = (await call("https://api.groq.com/openai/v1/models", { headers: bearer(key) })) as { data: { id: string; active?: boolean }[] };
    return currentModels("groq", data.filter(m => m.active !== false).map(m => m.id));
  }
  if (provider === "gemini") {
    // Gemini answers a bad key with 400 (API_KEY_INVALID); listing involves no model, so 400 here means the key.
    const badKey = (e: unknown) => {
      throw e instanceof AiError && e.reason === "model" ? new AiError("auth") : e;
    };
    const { models } = (await call("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", { headers: { "x-goog-api-key": key } }).catch(badKey)) as {
      models: { name: string; supportedGenerationMethods?: string[] }[];
    };
    const ids = models.filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name.replace(/^models\//, ""));
    return currentModels("gemini", ids);
  }
  const ids: string[] = [];
  try {
    for await (const m of anthropic(key).models.list({ lifecycle: ["active"] })) {
      if (m.lifecycle === "active") ids.push(m.id);
    }
  } catch (err) {
    anthropicFail(err);
  }
  return currentModels("anthropic", ids);
}

// Claude models that take the server-side refusal fallback (`fallbacks: "default"`).
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-fable-5-1", "claude-sonnet-5-5"]);

/** A screenshot sent with a prompt (D-153): base64 JPEG, already downsized. */
export type AiImage = { mediaType: "image/jpeg"; data: string };
/**
 * maxTokens: room for the answer, and for thinking on models that always think (Claude Opus 5.5 counts thinking
 * against max_tokens, so a small cap returns an empty answer). json: ask for JSON where the API supports it safely.
 */
/** `repair`: runJson's "send it again as bare JSON" turn; Pandora AI doesn't count it as another use. */
export type AiOptions = { maxTokens?: number; images?: AiImage[]; json?: boolean; repair?: boolean };

const LONG = 45_000; // tagging a batch with screenshots, or reading a whole library, takes longer than a ping

/** One completion, optionally with screenshots. "omniroute" is Pandora's shared gateway (OpenAI-compatible). Throws AiError. */
export async function complete(provider: Provider | "omniroute", key: string, model: string, system: string, prompt: string, opts: AiOptions = {}): Promise<string> {
  const { maxTokens = 8000, images = [], json = false } = opts;
  if (provider === "openrouter" || provider === "openai" || provider === "groq" || provider === "omniroute") {
    const base = { openrouter: "https://openrouter.ai/api/v1", openai: "https://api.openai.com/v1", groq: "https://api.groq.com/openai/v1", omniroute: (process.env.OMNIROUTE_URL ?? "").replace(/\/$/, "") }[provider];
    const url = base + "/chat/completions";
    const headers = provider === "openrouter" ? { ...bearer(key), "X-OpenRouter-Title": "Pandora" } : bearer(key);
    const content = images.length ? [{ type: "text", text: prompt }, ...images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mediaType};base64,${i.data}` } }))] : prompt;
    // No temperature or JSON mode here: reasoning models and some OpenRouter providers reject them; the prompt asks for JSON.
    const body = { model, messages: [{ role: "system", content: system }, { role: "user", content }] };
    const res = (await call(url, { method: "POST", headers, body: JSON.stringify(body) }, LONG)) as { choices?: { message?: { content?: string } }[] };
    return res.choices?.[0]?.message?.content ?? "";
  }
  if (provider === "gemini") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    // Gemini 3.x (D-176): low thinking and low image resolution (280 instead of 1,120 tokens per screenshot) are plenty
    // for tagging and search, and cut each call's tokens several times over. A model that rejects them is asked again without.
    const body = (lean: boolean) => ({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }, ...images.map((i) => ({ inline_data: { mime_type: i.mediaType, data: i.data }, ...(lean ? { mediaResolution: { level: "MEDIA_RESOLUTION_LOW" } } : {}) }))] }],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: maxTokens,
        ...(json ? { responseMimeType: "application/json" } : {}),
        ...(lean ? { thinkingConfig: { thinkingLevel: "low" } } : {}),
      },
    });
    const send = (lean: boolean) =>
      call(url, { method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body(lean)) }, LONG) as Promise<{
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      }>;
    const lean = /^gemini-3/.test(model);
    const res = await send(lean).catch((err) => {
      if (lean && err instanceof AiError && err.reason === "model") return send(false);
      throw err;
    });
    return res.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "";
  }
  try {
    // No temperature: newer Claude models reject sampling parameters with a 400.
    const res = await anthropic(key, LONG).beta.messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages: [
        {
          role: "user",
          content: images.length ? [...images.map((i) => ({ type: "image" as const, source: { type: "base64" as const, media_type: i.mediaType, data: i.data } })), { type: "text" as const, text: prompt }] : prompt,
        },
      ],
      ...(FALLBACK_MODELS.has(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    }, { signal: currentOperation()?.signal });
    if (res.stop_reason === "refusal") throw new AiError("unavailable");
    return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  } catch (err) {
    if (err instanceof AiError) throw err;
    return anthropicFail(err);
  }
}

/**
 * Runs only the user's selected AI. Failures are recorded for Settings; choosing another service is manual.
 * `only` tests a specific provider without changing the selection. Never throws on provider failure.
 * A model that can't read images (a 400) is asked again without them, so screenshots never cost a working setup.
 */
export async function runAi(supabase: SupabaseClient<Database>, system: string, prompt: string, opts: AiOptions = {}, only?: Provider): Promise<AiResult> {
  return withAiWork(supabase,()=>runSelectedAi(supabase,system,prompt,opts,only));
}

async function runSelectedAi(supabase: SupabaseClient<Database>, system: string, prompt: string, opts: AiOptions, only?: Provider): Promise<AiResult> {
  let query = supabase.from("ai_connections").select("user_id,provider,model,key_ciphertext,status,position,checked_at").order("position");
  if (only) query = query.eq("provider", only);
  // Position zero is the explicit selection; no zero means Pandora AI. Never skip a failed selection.
  const result = await query;
  if (result.error) return { ok: false, reason: "unavailable", message: AI_MESSAGES.unavailable };
  const conns = result.data?.filter(c => only ? c.provider === only : c.position === 0).slice(0, 1) ?? [];
  const shared = !only && !conns.length && sharedAiEnabled();
  if (!conns.length && !shared) return { ok: false, reason: "not_connected", message: AI_MESSAGES.not_connected };

  let failure: AiReason = "unavailable";
  for (const conn of conns) {
    const checked_at = new Date().toISOString();
    const mark = (fields: { status: "ok" | "error"; last_error: string | null }) =>
      supabase.from("ai_connections").update({ ...fields, checked_at }).eq("user_id", conn.user_id).eq("provider", conn.provider);
    const ask = (o: AiOptions) => complete(conn.provider as Provider, open(conn.key_ciphertext), conn.model!, system, prompt, o);
    try {
      if (!conn.model) return { ok: false, reason: "model", message: AI_MESSAGES.model };
      let text: string;
      try {
        text = await ask(opts);
      } catch (err) {
        if (!(err instanceof AiError && err.reason === "model" && opts.images?.length)) throw err;
        text = await ask({ ...opts, images: [] });
      }
      await mark({ status: "ok", last_error: null });
      return { ok: true, text, model: conn.model!,  };
    } catch (err) {
      failure = err instanceof AiError ? err.reason : "unavailable";
      await mark({ status: "error", last_error: AI_MESSAGES[failure] });
    }
  }
  // Pandora only runs when selected, never as a fallback from a personal connection.
  if (shared) return askShared(supabase, system, prompt, opts);
  return { ok: false, reason: failure, message: AI_MESSAGES[failure] };
}

/**
 * Reserve a daily slot before contacting Pandora AI; only the server can charge or release it (D-369).
 * The included JSON repair follows an already charged response and needs no second slot.
 */
async function askShared(supabase: SupabaseClient<Database>, system: string, prompt: string, opts: AiOptions): Promise<AiResult> {
  let admin: SupabaseClient<Database> | undefined;
  let reservation: string | undefined;
  const ask = (o: AiOptions) => complete("omniroute", process.env.OMNIROUTE_KEY!, process.env.OMNIROUTE_MODEL || "auto", system, prompt, o);
  try {
    if (!opts.repair) {
      const { data: claims, error: authError } = await supabase.auth.getClaims();
      const key = process.env.SUPABASE_SECRET_KEY;
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (authError || !claims?.claims.sub || !key || !url) throw new AiError("unavailable");
      admin = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
      const operation=currentOperation();
      const { data, error } = operation
        ? await admin.rpc("reserve_operation_ai",{p_user:claims.claims.sub,p_operation:operation.id})
        : await admin.rpc("reserve_shared_ai", { p_user_id: claims.claims.sub });
      if (error) throw new AiError("unavailable");
      if (data === null) return { ok: false, reason: "quota", message: SHARED_SPENT };
      if (typeof data !== "string" || !data) throw new AiError("unavailable");
      reservation = data;
    }
    let text: string;
    try {
      text = await ask(opts);
    } catch (err) {
      if (!(err instanceof AiError && err.reason === "model" && opts.images?.length)) throw err;
      text = await ask({ ...opts, images: [] }); // a free model that can't read screenshots tags from text
    }
    if (!text.trim()) throw new AiError("unavailable");
    if (reservation && admin) {
      const { data, error } = await admin.rpc("finish_shared_ai", { p_reservation: reservation, p_success: true });
      if (error || data !== true) throw new AiError("unavailable");
    }
    return { ok: true, text, model: "pandora-ai" };
  } catch (err) {
    if (reservation && admin) {
      try {
        const { error } = await admin.rpc("finish_shared_ai", { p_reservation: reservation, p_success: false });
        if (error) console.warn("Pandora AI slot release unavailable; the hold will expire.");
      } catch { console.warn("Pandora AI slot release unavailable; the hold will expire."); }
    }
    // Never "your key was rejected": these are Pandora's keys, not yours.
    const reason = err instanceof AiError && err.reason === "quota" ? "quota" : "unavailable";
    return { ok: false, reason, message: "Pandora AI is busy right now. Tag by hand, or try again in a minute." };
  }
}

/**
 * runAi for JSON answers: parses with `parse`, and if the model wrapped or broke the JSON, asks once more for the bare
 * object. Different models drift differently; one repair turn makes every connected model usable.
 */
export async function runJson<T>(supabase: SupabaseClient<Database>, system: string, prompt: string, parse: (raw: string) => T | null, opts: AiOptions = {}): Promise<{ ok: true; value: T; model: string; switched?: AiSwitch } | { ok: false; reason: AiReason; message: string }> {
  const first = await runAi(supabase, system, prompt, { ...opts, json: true });
  if (!first.ok) return first;
  const value = parse(first.text);
  if (value !== null) return { ok: true, value, model: first.model, switched: first.switched };
  const again = await runAi(supabase, system, `${prompt}\n\nYour previous reply could not be read. Reply again with only the JSON object described above: no prose, no code fences.`, { ...opts, json: true, repair: true });
  if (!again.ok) return again;
  const second = parse(again.text);
  return second !== null ? { ok: true, value: second, model: again.model, switched: first.switched ?? again.switched } : { ok: false, reason: "unavailable", message: "Your AI's answer couldn't be used. Try again, or pick another model in Settings." };
}
