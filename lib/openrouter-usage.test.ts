import { expect, test } from "vitest";
import { parseOpenRouterUsage } from "./openrouter-usage";

test("reads only reported OpenRouter tier and usage, including zero", () => {
  expect(parseOpenRouterUsage({ data: { is_free_tier: true, usage: 0, usage_daily: 0, limit_remaining: null, free_model_daily_requests: { used: 12, limit: 50, remaining: 38 } } })).toEqual({ tier: "Free", used: 0, daily: 0, remaining: null, freeRequests: { used: 12, limit: 50, remaining: 38 } });
  expect(parseOpenRouterUsage({ data: { is_free_tier: false, usage: 2.5, limit_remaining: 7.5 } })).toMatchObject({ tier: "Paid", used: 2.5, remaining: 7.5, daily: null });
});

test("missing and malformed usage never becomes a made-up zero or balance", () => {
  for (const raw of [null, {}, { data: {} }, { data: { is_free_tier: true, usage: "2" } }, { data: { is_free_tier: false, usage: -1 } }, { data: { is_free_tier: true, usage: Infinity } }]) expect(parseOpenRouterUsage(raw)).toBeNull();
});
