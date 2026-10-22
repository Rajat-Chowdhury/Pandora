/** Shared AI is metered in daily calls, not provider tokens or money. */
export function aiAllowance(usage: { used: number; limit: number } | null) {
  if (!usage || !Number.isFinite(usage.used) || !Number.isFinite(usage.limit) || usage.limit <= 0) return null;
  const used = Math.min(usage.limit, Math.max(0, usage.used));
  const remaining = usage.limit - used;
  return { used, limit: usage.limit, remaining, fraction: remaining / usage.limit, low: remaining / usage.limit <= .2 };
}
export const SHARED_DAILY_CALLS = 60;

