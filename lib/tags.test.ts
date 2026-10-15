import { expect, test } from "vitest";
import { rootColor, slugifyTagPath, tagAncestors, tagColor } from "./tags";

test("tagColor shades children of a root and greys out unknown roots", () => {
  const roots = new Map([["motion", "oklch(0.74 0.14 280)"]]);
  expect(tagColor("motion", roots)).toBe("oklch(0.74 0.14 280)");
  expect(tagColor("motion/scroll/parallax", roots)).toBe("oklch(0.62 0.14 280)");
  expect(tagColor("unknown/x", roots)).toBe("rgb(247 244 237 / 0.4)");
});

test("slugifyTagPath makes DB-valid nested paths", () => {
  expect(slugifyTagPath("Components / Animated Buttons")).toBe("components/animated-buttons");
  expect(slugifyTagPath("  Motion//Scroll  ")).toBe("motion/scroll");
  expect(slugifyTagPath("Café UI")).toBe("cafe-ui");
  expect(slugifyTagPath("#ascii")).toBe("ascii");
  expect(slugifyTagPath("!!!/ /")).toBe("");
});

test("slugs always satisfy the database check constraint", () => {
  const dbCheck = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/;
  for (const s of ["A--B", "-x-", "UI/UX ✨ inspo", "3D / WebGL"]) expect(slugifyTagPath(s)).toMatch(dbCheck);
});

test("tagAncestors lists the branch root-first", () => {
  expect(tagAncestors("components/buttons/animated")).toEqual(["components", "components/buttons", "components/buttons/animated"]);
  expect(tagAncestors("ascii")).toEqual(["ascii"]);
});

test("rootColor cycles the palette", () => {
  expect(rootColor(0)).toBe("oklch(0.74 0.14 25)");
  expect(rootColor(10)).toBe(rootColor(0));
});
