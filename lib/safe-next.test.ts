import { expect, test } from "vitest";
import { safeNext } from "./safe-next";

test("allows relative paths", () => {
  expect(safeNext("/app?view=grid")).toBe("/app?view=grid");
});

test("rejects open redirects and empty values", () => {
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "app", "", null, undefined]) {
    expect(safeNext(bad)).toBe("/app");
  }
});
