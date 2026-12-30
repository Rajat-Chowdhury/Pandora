import "server-only";
import { adminDb, type AdminDb, type Db } from "./db";
import { SHARED_DAILY_CALLS } from "./ai-usage";
import { withAiWork } from "./ai-work";
import { currentOperation, checkOperation, operationSignal } from "./workspace-operation";

// Pandora AI (D-279): everyone gets free shared AI through one OmniRoute gateway that pools free-tier providers and
// falls through them as quotas run out. Pandora pays for nothing (D-69). Any failure means "do it by hand".
// People who want their own AI connect their AI app to Pandora instead of pasting a key here (D-443, D-445).

export type AiReason = "not_connected" | "quota" | "model" | "unavailable";
export type AiResult = { ok: true; text: string; model: string } | { ok: false; reason: AiReason; message: string };

/** Shared AI per user per day (D-279): fair use of the free pool, so one person or script can't drain it for everyone. */
export { SHARED_DAILY_CALLS };
const SHARED_SPENT = "Pandora AI usage has run out for today. It resets at midnight UTC. Use your own AI app, or continue manually.";
/** Pandora AI is on when the server has its gateway configured; the key lives only in server env vars. */
export const sharedAiEnabled = () => Boolean(process.env.OMNIROUTE_URL && process.env.OMNIROUTE_KEY);

export class AiError extends Error {
  constructor(readonly reason: AiReason) {
    super(reason);
  }
}

/** HTTP status from the gateway → what to do about it. A rejected key is Pandora's problem, never yours. */
export function classify(status: number | undefined): AiReason {
  if (status === 402 || status === 429) return "quota";
  if (status === 400 || status === 404) return "model";
  return "unavailable";
}

const TIMEOUT = 45_000; // tagging a batch with screenshots, or reading a whole library, takes a while

/** Anything that could be a key or token (24+ key-like characters in a row) becomes [redacted]. */
export const redact = (text: string) => text.replace(/[A-Za-z0-9_\-]{24,}/g, "[redacted]");

async function call(url: string, init: RequestInit) {
  let res: Response;
  try {
    checkOperation();
    res = await fetch(url, { ...init, signal: operationSignal(TIMEOUT) });
    // A provider's 5xx ("high demand", overloaded) is usually over in a second or two: one retry.
    if (res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1500));
      checkOperation();
      res = await fetch(url, { ...init, signal: operationSignal(TIMEOUT) });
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

/** A screenshot sent with a prompt (D-153): base64 JPEG, already downsized. */
export type AiImage = { mediaType: "image/jpeg"; data: string };
/** `repair`: runJson's "send it again as bare JSON" turn; it doesn't count as another use. */
export type AiOptions = { images?: AiImage[]; repair?: boolean };

/** One completion from Pandora's gateway (OpenAI-compatible), optionally with screenshots. Throws AiError. */
export async function complete(system: string, prompt: string, { images = [] }: AiOptions = {}): Promise<string> {
  const content = images.length ? [{ type: "text", text: prompt }, ...images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mediaType};base64,${i.data}` } }))] : prompt;
  // No temperature or JSON mode here: some pooled models reject them; the prompt asks for JSON.
  const res = (await call(`${(process.env.OMNIROUTE_URL ?? "").replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.OMNIROUTE_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.OMNIROUTE_MODEL || "auto", messages: [{ role: "system", content: system }, { role: "user", content }] }),
  })) as { choices?: { message?: { content?: string } }[] };
  return res.choices?.[0]?.message?.content ?? "";
}

/** Asks Pandora AI. Never throws on failure. */
export async function runAi(supabase: Db, system: string, prompt: string, opts: AiOptions = {}): Promise<AiResult> {
  return withAiWork(supabase, async () => sharedAiEnabled()
    ? askShared(supabase, system, prompt, opts)
    : { ok: false, reason: "not_connected", message: "Pandora AI isn't available right now. Tag by hand instead." });
}

/**
 * Reserve a daily slot before contacting Pandora AI; only the server can charge or release it (D-369).
 * The included JSON repair follows an already charged response and needs no second slot.
 */
async function askShared(supabase: Db, system: string, prompt: string, opts: AiOptions): Promise<AiResult> {
  let admin: AdminDb | undefined;
  let reservation: string | undefined;
  try {
    if (!opts.repair) {
      const { data: claims, error: authError } = await supabase.auth.getClaims();
      admin = adminDb();
      if (authError || !claims?.claims.sub || !admin) throw new AiError("unavailable");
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
      text = await complete(system, prompt, opts);
    } catch (err) {
      if (!(err instanceof AiError && err.reason === "model" && opts.images?.length)) throw err;
      text = await complete(system, prompt, { ...opts, images: [] }); // a free model that can't read screenshots tags from text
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
    const reason = err instanceof AiError && err.reason === "quota" ? "quota" : "unavailable";
    return { ok: false, reason, message: "Pandora AI is busy right now. Tag by hand, or try again in a minute." };
  }
}

/**
 * runAi for JSON answers: parses with `parse`, and if the model wrapped or broke the JSON, asks once more for the bare
 * object. Different models drift differently; one repair turn makes every pooled model usable.
 */
export async function runJson<T>(supabase: Db, system: string, prompt: string, parse: (raw: string) => T | null, opts: AiOptions = {}): Promise<{ ok: true; value: T; model: string } | { ok: false; reason: AiReason; message: string }> {
  const first = await runAi(supabase, system, prompt, opts);
  if (!first.ok) return first;
  const value = parse(first.text);
  if (value !== null) return { ok: true, value, model: first.model };
  const again = await runAi(supabase, system, `${prompt}\n\nYour previous reply could not be read. Reply again with only the JSON object described above: no prose, no code fences.`, { ...opts, repair: true });
  if (!again.ok) return again;
  const second = parse(again.text);
  return second !== null ? { ok: true, value: second, model: again.model } : { ok: false, reason: "unavailable", message: "The AI's answer couldn't be used. Try again." };
}
