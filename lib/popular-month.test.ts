import { expect, test } from "vitest";
import { previousPopularMonth } from "./popular-month";

test("monthly refresh uses the previous UTC calendar month across year/timezone boundaries", () => {
  expect(previousPopularMonth(new Date("2027-01-01T00:00:00Z"))).toBe("2026-12-01");
  expect(previousPopularMonth(new Date("2026-03-01T01:00:00+05:30"))).toBe("2026-01-01");
  expect(previousPopularMonth(new Date("2026-03-01T06:00:00Z"))).toBe("2026-02-01");
});
