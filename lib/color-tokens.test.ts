import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parseColorTokens, primitives } from "./color-tokens";
import { rootColor, tagColor } from "./tags";

const css = readFileSync(new URL("../app/colors.css", import.meta.url), "utf8");
const declared = (name: string) => css.match(new RegExp(`--color-${name}:\\s*([^;]+);`))?.[1].trim();

test("TS primitives mirror app/colors.css exactly", () => {
  for (const [name, value] of Object.entries(primitives)) expect(declared(name)?.toLowerCase(), name).toBe(value.toLowerCase());
});

test("raw colour literals live only in the primitive layer", () => {
  const [, primitiveLayer, rest] = css.split(/── [12] · /);
  expect(primitiveLayer).toMatch(/#[0-9a-f]{3,8}/i);
  expect(rest.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(\d/i);
});

test("the showcase parser finds every layer and group", () => {
  const layers = parseColorTokens(css);
  expect(layers.map((l) => l.title)).toEqual(["1 · Primitives", "2 · Semantic", "3 · Component"]);
  const [primitive, semantic, component] = layers;
  expect(primitive.groups.find((g) => g.title === "neutral")?.tokens.map((t) => t.name)).toContain("--color-neutral-1000");
  expect(semantic.groups.find((g) => g.title === "Backgrounds")?.tokens[0]).toEqual({ name: "--color-canvas", value: "var(--color-neutral-1000)", note: "page" });
  expect(component.groups.find((g) => g.title === "Landing (app/landing.css)")?.scope).toBe(".landing");
  expect(layers.flatMap((l) => l.groups).every((g) => g.tokens.length > 0)).toBe(true);
});

test("stored root tag colours keep their exact strings", () => {
  expect(Array.from({ length: 14 }, (_, i) => rootColor(i))).toEqual(["oklch(0.74 0.14 25)", "oklch(0.74 0.14 60)", "oklch(0.74 0.14 95)", "oklch(0.74 0.14 140)", "oklch(0.74 0.14 175)", "oklch(0.74 0.14 210)", "oklch(0.74 0.14 245)", "oklch(0.74 0.14 280)", "oklch(0.74 0.14 315)", "oklch(0.74 0.14 350)", "oklch(0.74 0.14 43)", "oklch(0.74 0.14 181)", "oklch(0.74 0.14 318)", "oklch(0.74 0.14 96)"]);
  expect(tagColor("motion/scroll/x", new Map([["motion", "oklch(0.74 0.14 25)"]]))).toBe("oklch(0.62 0.14 25)");
  expect(tagColor("unknown", new Map())).toBe("rgb(247 244 237 / 0.4)");
});
