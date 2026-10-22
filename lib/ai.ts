import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { open } from "./secret-box";

// Pandora AI (D-279): everyone gets free shared AI through one OmniRoute gateway that pools free-tier providers and
// falls through them as quotas run out; a direct OpenRouter key backs it up. Users may still bring their own keys
// (tried first, outside the shared budget). Pandora pays for nothing (D-69). Any failure means "do it by hand".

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
  quota: "Your AI account is out of credits or rate-limited. Try again in a minute.",
  model: "The selected AI model isn't available. Pick another in Settings.",
  unavailable: "Your AI isn't responding right now. Try again in a minute.",
};

/** Shared AI per user per day (D-279): fair use of the free pool, so one person or script can't drain it for everyone. */
export const SHARED_DAILY_CALLS = 60;
const SHARED_SPENT = "You've used today's free Pandora AI. Tag by hand, try again tomorrow, or add your own AI key in Settings.";
/** Pandora AI is on when the server has its gateway (or backup) configured; keys live only in server env vars. */
export const sharedAiEnabled = () => Boolean((process.env.OMNIROUTE_URL && process.env.OMNIROUTE_KEY) || (process.env.OPENROUTER_BACKUP_KEY && process.env.OPENROUTER_BACKUP_MODEL));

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
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout) });
    // A provider's 5xx ("high demand", overloaded) is usually over in a second or two: one retry, like the Anthropic SDK's.
    if (res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1500));
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout) });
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

/**
 * Models this key can use, best default first. Listing is free on every provider, so it doubles as key validation.
 * Defaults favour free/cheap models: the user pays for every call (D-69).
 */
export async function listModels(provider: Provider, key: string): Promise<string[]> {
  if (provider === "openrouter") {
    await call("https://openrouter.ai/api/v1/key", { headers: bearer(key) }); // validates the key
    const { data } = (await call("https://openrouter.ai/api/v1/models", {})) as { data: { id: string; pricing?: { prompt?: string } }[] };
    const free = (m: { id: string; pricing?: { prompt?: string } }) => m.id.endsWith(":free") || m.pricing?.prompt === "0";
    return [...data.filter(free), ...data.filter((m) => !free(m))].map((m) => m.id);
  }
  if (provider === "openai") {
    const { data } = (await call("https://api.openai.com/v1/models", { headers: bearer(key) })) as { data: { id: string }[] };
    const chat = data.map((m) => m.id).filter((id) => /^(gpt-|o\d)/.test(id) && !/(audio|realtime|tts|transcribe|image|embed|search|instruct)/.test(id));
    return chat.sort((a, b) => Number(b.includes("mini")) - Number(a.includes("mini")));
  }
  if (provider === "groq") {
    // Groq's free tier (~1,000 requests a day, D-177). Llama 4 Scout first: fast and it reads screenshots.
    const { data } = (await call("https://api.groq.com/openai/v1/models", { headers: bearer(key) })) as { data: { id: string; active?: boolean }[] };
    const chat = data.filter((m) => m.active !== false && !/(whisper|tts|guard|orpheus)/.test(m.id)).map((m) => m.id);
    return chat.sort((a, b) => Number(b.includes("llama-4-scout")) - Number(a.includes("llama-4-scout")));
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
    return ids.sort((a, b) => Number(b.includes("flash")) - Number(a.includes("flash")));
  }
  const ids: string[] = [];
  try {
    for await (const m of anthropic(key).models.list()) ids.push(m.id);
  } catch (err) {
    anthropicFail(err);
  }
  return ids.sort((a, b) => Number(b === "claude-opus-5-5") - Number(a === "claude-opus-5-5"));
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
const RETRY_AFTER_MS = 10 * 60_000;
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
    });
    if (res.stop_reason === "refusal") throw new AiError("unavailable");
    return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  } catch (err) {
    if (err instanceof AiError) throw err;
    return anthropicFail(err);
  }
}

/**
 * Runs a prompt on the signed-in user's connected AIs (D-178): healthy connections first, in your order, then the ones
 * that failed last time (quota resets, outages end). Whatever fails is recorded on its connection, so Settings shows it,
 * and the next one answers. Never throws: all failing = manual fallback (D-69). `only` limits it to one provider (Test).
 * A model that can't read images (a 400) is asked again without them, so screenshots never cost a working setup.
 */
export async function runAi(supabase: SupabaseClient<Database>, system: string, prompt: string, opts: AiOptions = {}, only?: Provider): Promise<AiResult> {
  let query = supabase.from("ai_connections").select("user_id,provider,model,key_ciphertext,status,position,checked_at").order("position");
  if (only) query = query.eq("provider", only);
  // A failure from the last 10 minutes waits at the back; an older one may have recovered (quotas reset), so it gets its turn again (D-184).
  const resting = (c: { status: string; checked_at: string | null }) => c.status === "error" && !!c.checked_at && Date.now() - Date.parse(c.checked_at) < RETRY_AFTER_MS;
  const conns = (await query).data?.filter((c) => c.model).sort((a, b) => Number(resting(a)) - Number(resting(b))) ?? [];
  const shared = !only && sharedAiEnabled();
  if (!conns.length && !shared) return { ok: false, reason: "not_connected", message: AI_MESSAGES.not_connected };

  let failure: AiReason = "unavailable";
  let first: { provider: Provider; reason: AiReason } | null = null; // the one you expected to answer
  for (const conn of conns) {
    const checked_at = new Date().toISOString();
    const mark = (fields: { status: "ok" | "error"; last_error: string | null }) =>
      supabase.from("ai_connections").update({ ...fields, checked_at }).eq("user_id", conn.user_id).eq("provider", conn.provider);
    const ask = (o: AiOptions) => complete(conn.provider as Provider, open(conn.key_ciphertext), conn.model!, system, prompt, o);
    try {
      let text: string;
      try {
        text = await ask(opts);
      } catch (err) {
        if (!(err instanceof AiError && err.reason === "model" && opts.images?.length)) throw err;
        text = await ask({ ...opts, images: [] });
      }
      await mark({ status: "ok", last_error: null });
      return { ok: true, text, model: conn.model!, ...(first ? { switched: { from: first.provider, to: conn.provider as Provider, reason: first.reason } } : {}) };
    } catch (err) {
      failure = err instanceof AiError ? err.reason : "unavailable";
      first ??= { provider: conn.provider as Provider, reason: failure };
      await mark({ status: "error", last_error: AI_MESSAGES[failure] });
    }
  }
  // Then Pandora AI, shared by everyone: quietly, with no "switch?" notice (nothing for you to change).
  if (shared) return askShared(supabase, system, prompt, opts);
  return { ok: false, reason: failure, message: AI_MESSAGES[failure] };
}

/**
 * Pandora AI (D-279): one call from the shared free pool. The daily budget is taken first, atomically in the database
 * (take_shared_ai only ever counts up, so it can't be reset from the browser). OmniRoute picks a free provider and
 * falls through them as quotas run out; if the gateway itself is down, a direct OpenRouter free model answers.
 */
async function askShared(supabase: SupabaseClient<Database>, system: string, prompt: string, opts: AiOptions): Promise<AiResult> {
  // Check the allowance first, count the use only once Pandora AI answers: a busy gateway doesn't cost you a use.
  // shortcut: two requests at the very same moment can both pass the check and land one over the limit; rate limits keep that tiny.
  const { data: used, error } = await supabase.rpc("shared_ai_used");
  if (error) return { ok: false, reason: "unavailable", message: AI_MESSAGES.unavailable };
  if (!opts.repair && (used ?? 0) >= SHARED_DAILY_CALLS) return { ok: false, reason: "quota", message: SHARED_SPENT }; // a repair belongs to an answered, counted call
  const routes: ["omniroute" | "openrouter", string | undefined, string | undefined][] = [
    ["omniroute", process.env.OMNIROUTE_URL && process.env.OMNIROUTE_KEY, process.env.OMNIROUTE_MODEL || "auto"], // key only counts with a URL
    ["openrouter", process.env.OPENROUTER_BACKUP_KEY, process.env.OPENROUTER_BACKUP_MODEL],
  ];
  let failure: AiReason = "unavailable";
  for (const [endpoint, key, model] of routes) {
    if (!key || !model) continue;
    const ask = (o: AiOptions) => complete(endpoint, key, model, system, prompt, o);
    try {
      let text: string;
      try {
        text = await ask(opts);
      } catch (err) {
        if (!(err instanceof AiError && err.reason === "model" && opts.images?.length)) throw err;
        text = await ask({ ...opts, images: [] }); // a free model that can't read screenshots tags from text
      }
      if (!opts.repair) await supabase.rpc("take_shared_ai", { p_limit: SHARED_DAILY_CALLS });
      return { ok: true, text, model: "pandora-ai" };
    } catch (err) {
      failure = err instanceof AiError ? err.reason : "unavailable";
    }
  }
  // Never "your key was rejected": these are Pandora's keys, not yours.
  return { ok: false, reason: failure === "quota" ? "quota" : "unavailable", message: "Pandora AI is busy right now. Tag by hand, or try again in a minute." };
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
