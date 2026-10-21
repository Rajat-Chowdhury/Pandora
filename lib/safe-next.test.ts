import { expect, test } from "vitest";
import { safeNext } from "./safe-next";

test("allows relative paths", () => {
  expect(safeNext("/app?view=grid")).toBe("/app?view=grid");
});

test("rejects open redirects and empty values", () => {
  // Browsers strip tabs and newlines, so "/\t/evil.com" would become "//evil.com".
  for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "/\r\n/evil.com", "https://evil.com", "app", "", null, undefined]) {
    expect(safeNext(bad)).toBe("/app");
  }
});
