// Monthly dead-link check (D-67, D-106). No AI: just whether the page still answers.

export type Health = "ok" | "suspect" | "dead" | "unknown";
export type Probe = "ok" | "gone" | "unknown";

export const RECHECK_MS = 30 * 24 * 3600_000; // healthy links: once a month
export const SUSPECT_MS = 24 * 3600_000; // a failure is confirmed a day later

/**
 * One fetch's outcome. Gone only on 404/410 or a domain that no longer resolves; 401/403/429, timeouts and blocked
 * addresses are unknown, because social sites routinely refuse bots. A page too big to read in full clearly exists.
 */
export function classifyProbe(err: unknown): Probe {
  if (!err) return "ok";
  const message = err instanceof Error ? err.message : String(err);
  const cause = (err as { cause?: { code?: string } })?.cause?.code ?? (err as { code?: string })?.code;
  if (message === "Too large") return "ok";
  if (/^HTTP (404|410)$/.test(message)) return "gone";
  if (cause === "ENOTFOUND") return "gone";
  return "unknown";
}

/** Next health: a first "gone" is only suspect; a second one at least a day later makes it dead. */
export function nextHealth(prev: Health, probe: Probe, sinceLastCheck: number): Health {
  if (probe === "ok") return "ok";
  if (probe === "unknown") return prev === "dead" ? "dead" : "unknown";
  if (prev === "dead") return "dead";
  return prev === "suspect" && sinceLastCheck >= SUSPECT_MS ? "dead" : "suspect";
}

/** Due for a check: never checked, a month old, or a suspect whose day has passed. */
export function isDue(health: Health, checkedAt: string | null, now = Date.now()) {
  if (!checkedAt) return true;
  const age = now - Date.parse(checkedAt);
  return health === "suspect" ? age >= SUSPECT_MS : age >= RECHECK_MS;
}
