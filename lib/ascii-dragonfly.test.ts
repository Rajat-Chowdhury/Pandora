import { expect, test } from "vitest";
import { DRAGONFLY_ASCII } from "./ascii-dragonfly";

test("the sample is deterministic plain ASCII with fixed-width rows and tonal shading", () => {
  const art = DRAGONFLY_ASCII;
  const rows = art.split("\n");
  expect(rows).toHaveLength(45);
  expect(rows.every(row => row.length === 120)).toBe(true);
  expect(art).toMatch(/^[ .:\-=+*#%@\n]+$/);
  expect(new Set(art.replace(/\s/g, "")).size).toBeGreaterThanOrEqual(7);
  expect(art.match(/\S/g)!.length / art.length).toBeGreaterThan(0.1);
  expect(art.match(/\S/g)!.length / art.length).toBeLessThan(0.8);
});

test("the supplied tonal reference keeps its original detail and spacing", () => {
  expect(DRAGONFLY_ASCII.split("\n")[0]).toBe("                                                                   :-=*#%@@%#+-:.               ..--====+*%@@@@@@@@@@@@@");
  expect(DRAGONFLY_ASCII).toContain("*%#%@@%@@%%@@@@@@@@@@@@@@@@@@@#*@@@@-");
});
