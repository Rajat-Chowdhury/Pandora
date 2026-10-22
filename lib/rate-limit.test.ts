import { expect, test } from "vitest";
import { rateLimit } from "./rate-limit";

test("allows up to the limit per window, then recovers", () => {
  const key = "user-1";
  expect([1, 2, 3].map((i) => rateLimit(key, 2, 1000, i))).toEqual([true, true, false]);
  expect(rateLimit(key, 2, 1000, 1002)).toBe(true); // first call aged out
  expect(rateLimit("user-2", 2, 1000, 3)).toBe(true); // keys are independent
});

test("shared limits come from the database, with this instance's memory as the fallback", async () => {
  const { sharedRateLimit } = await import("./rate-limit");
  const db = (answer: { data?: unknown; error?: unknown }) => ({ rpc: async (name: string, args: unknown) => (calls.push([name, args]), answer) }) as never;
  const calls: unknown[] = [];
  expect(await sharedRateLimit(db({ data: false }), "save:u1", 5, 60_000)).toBe(false);
  expect(calls).toEqual([["hit_rate_limit", { p_key: "save:u1", p_limit: 5, p_window_seconds: 60 }]]);
  // Database unreachable: falls back to memory (fresh key, so allowed, then counted).
  expect(await sharedRateLimit(db({ error: { message: "down" } }), "fallback-key", 1, 60_000)).toBe(true);
  expect(await sharedRateLimit(db({ error: { message: "down" } }), "fallback-key", 1, 60_000)).toBe(false);
});
