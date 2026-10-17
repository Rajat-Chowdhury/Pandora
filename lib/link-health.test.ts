import { expect, test } from "vitest";
import { classifyProbe, isDue, nextHealth, RECHECK_MS, SUSPECT_MS } from "./link-health";

test("only 404/410 and a vanished domain count as gone; bot walls and timeouts are unknown", () => {
  expect(classifyProbe(null)).toBe("ok");
  expect(classifyProbe(new Error("Too large"))).toBe("ok");
  expect(classifyProbe(new Error("HTTP 404"))).toBe("gone");
  expect(classifyProbe(new Error("HTTP 410"))).toBe("gone");
  expect(classifyProbe(Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }))).toBe("gone");
  for (const e of ["HTTP 403", "HTTP 429", "HTTP 500", "The operation was aborted due to timeout", "Blocked address"]) expect(classifyProbe(new Error(e))).toBe("unknown");
});

test("a link is dead only after failing twice, a day apart", () => {
  expect(nextHealth("ok", "gone", 0)).toBe("suspect");
  expect(nextHealth("suspect", "gone", SUSPECT_MS - 1)).toBe("suspect");
  expect(nextHealth("suspect", "gone", SUSPECT_MS)).toBe("dead");
  expect(nextHealth("suspect", "ok", SUSPECT_MS)).toBe("ok");
  expect(nextHealth("suspect", "unknown", SUSPECT_MS)).toBe("unknown");
  expect(nextHealth("dead", "unknown", RECHECK_MS)).toBe("dead");
});

test("checks are due monthly, and a day after a first failure", () => {
  const now = Date.parse("2026-10-17T00:00:00Z");
  expect(isDue("ok", null, now)).toBe(true);
  expect(isDue("ok", new Date(now - RECHECK_MS + 1000).toISOString(), now)).toBe(false);
  expect(isDue("ok", new Date(now - RECHECK_MS).toISOString(), now)).toBe(true);
  expect(isDue("suspect", new Date(now - SUSPECT_MS).toISOString(), now)).toBe(true);
});
