import { expect, test } from "vitest";
import { aiAllowance } from "./ai-usage";

test("daily allowance warns at 20% remaining, including exhaustion", () => {
  expect(aiAllowance({ used: 47, limit: 60 })?.low).toBe(false);
  expect(aiAllowance({ used: 48, limit: 60 })).toMatchObject({ remaining: 12, low: true, fraction: .2 });
  expect(aiAllowance({ used: 70, limit: 60 })).toMatchObject({ remaining: 0, low: true, fraction: 0 });
  expect(aiAllowance({ used: -1, limit: 60 })?.remaining).toBe(60);
});
test("unknown or invalid usage never implies available credits", () => {
  for (const value of [null, { used: 0, limit: 0 }, { used: NaN, limit: 60 }, { used: 2, limit: Infinity }]) expect(aiAllowance(value)).toBeNull();
});
