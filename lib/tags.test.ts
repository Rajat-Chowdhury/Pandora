import { expect, test } from "vitest";
import { canonicalTag, rootColor, slugifyTagPath, suspectPairs, tagAncestors, tagColor } from "./tags";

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

test("rootColor never repeats a root colour", () => {
  expect(rootColor(0)).toBe("oklch(0.74 0.14 25)");
  expect(new Set(Array.from({ length: 60 }, (_, i) => rootColor(i))).size).toBe(60);
});

test("similar words land on one branch instead of growing new ones (G1–G3)", () => {
  const mine = ["motion", "components", "components/button", "ai", "typography"];
  expect(["animation", "Movement", "motions", "transitions", "motoin"].map((t) => canonicalTag(slugifyTagPath(t), mine))).toEqual(Array(5).fill("motion"));
  expect(canonicalTag("buttons", mine)).toBe("components/button"); // a bare word finds it under any parent
  expect(canonicalTag("components/btn", mine)).toBe("components/button");
  expect(canonicalTag("animation/scroll", mine)).toBe("motion/scroll"); // parents fold too
  expect(canonicalTag("fonts", mine)).toBe("typography");
  expect(canonicalTag("ui", mine)).toBe("ui"); // short words never typo-match ("ai")
  expect(canonicalTag("carousel", mine)).toBe("carousel");
  expect(canonicalTag("movement", [])).toBe("motion"); // new branches still converge on the group name
});

test("hygiene flags look-alike tags and suggests merging into the busier one (G7)", () => {
  const paths = ["motion", "animation", "components/button", "components/buttons", "components/card", "ios/nav", "web/nav", "typograpy", "typography"];
  const counts: Record<string, number> = { motion: 9, animation: 2, "components/buttons": 4, "components/button": 1, typography: 5 };
  expect(suspectPairs(paths, (p) => counts[p] ?? 0)).toEqual([
    { from: "animation", into: "motion" },
    { from: "components/button", into: "components/buttons" },
    { from: "typograpy", into: "typography" },
  ]);
});
