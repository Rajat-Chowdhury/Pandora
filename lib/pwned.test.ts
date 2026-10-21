import { describe, expect, it } from "vitest";
import { inRange } from "./pwned";

describe("inRange", () => {
  const suffix = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";
  it("finds a leaked suffix", () => expect(inRange(`0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n${suffix}:9545824\r\n`, suffix)).toBe(true));
  it("ignores padding rows with a zero count", () => expect(inRange(`${suffix}:0\r\n`, suffix)).toBe(false));
  it("misses an unknown suffix", () => expect(inRange("0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n", suffix)).toBe(false));
});
