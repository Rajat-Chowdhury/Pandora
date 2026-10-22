export type OpenRouterUsage = { tier: "Free" | "Paid"; used: number; remaining: number | null; daily: number | null; freeRequests: { used: number; limit: number; remaining: number } | null };

const amount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;

export function parseOpenRouterUsage(raw: unknown): OpenRouterUsage | null {
  if (!raw || typeof raw !== "object" || !("data" in raw) || !raw.data || typeof raw.data !== "object") return null;
  const data = raw.data as Record<string, unknown>;
  const used = amount(data.usage);
  if (typeof data.is_free_tier !== "boolean" || used === null) return null;
  const free = data.free_model_daily_requests as Record<string, unknown> | undefined;
  const freeUsed = amount(free?.used), freeLimit = amount(free?.limit), freeRemaining = amount(free?.remaining);
  return {
    tier: data.is_free_tier ? "Free" : "Paid", used, remaining: amount(data.limit_remaining), daily: amount(data.usage_daily),
    freeRequests: freeUsed !== null && freeLimit !== null && freeRemaining !== null && freeRemaining <= freeLimit ? { used: freeUsed, limit: freeLimit, remaining: freeRemaining } : null,
  };
}
