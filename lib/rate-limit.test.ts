import { expect, test } from "vitest";
import { rateLimit } from "./rate-limit";

test("allows up to the limit per window, then recovers", () => {
  const key = "user-1";
  expect([1, 2, 3].map((i) => rateLimit(key, 2, 1000, i))).toEqual([true, true, false]);
  expect(rateLimit(key, 2, 1000, 1002)).toBe(true); // first call aged out
  expect(rateLimit("user-2", 2, 1000, 3)).toBe(true); // keys are independent
});
