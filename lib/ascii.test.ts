import { expect, test } from "vitest";
import { asciiSvg, fallbackAscii, asciiThumbSrc } from "./ascii";

test("blue and white content keeps its own colours and light background", () => {
  const svg = asciiSvg(new Uint8Array([255, 255, 255, 20, 80, 240, 255, 255, 255]), 3, 1);
  expect(svg).toContain('fill="rgb(255 255 255)"');
  expect(svg).toContain('fill="rgb(20 80 240)"');
});
test("black and white imagery stays monochrome, and flat images still show glyphs", () => {
  const svg = asciiSvg(new Uint8Array([0, 0, 0, 0, 0, 0, 255, 255, 255]), 3, 1);
  expect(svg).toContain('fill="rgb(0 0 0)"');
  expect(svg).toContain('fill="rgb(255 255 255)"');
  expect(asciiSvg(new Uint8Array([0, 0, 0]), 1, 1)).toContain('fill="rgb(247 244 237)"');
});
test("fallbacks are deterministic, host-specific and cannot inject markup", () => {
  expect(fallbackAscii("example.com")).toBe(fallbackAscii("example.com"));
  expect(fallbackAscii("example.com")).not.toBe(fallbackAscii("another.com"));
  expect(fallbackAscii('<script>alert(1)</script>')).not.toContain("script");
  expect(asciiThumbSrc("a/b.webp")).toBe("/api/thumbnail-ascii?path=a%2Fb.webp&v=4");
  expect(() => asciiSvg(new Uint8Array(2), 1, 1)).toThrow();
});

test("different inspirations span eight motifs and palette changes keep the chosen shape", () => {
  const motifs = new Set<string>();
  for (let i = 0; i < 100; i++) {
    const seed = `item-${i}`;
    const neutral = fallbackAscii(seed).match(/data-motif="(\d+)"/)![1];
    const coloured = asciiSvg(new Uint8Array([255, 255, 255, 20, 80, 240]), 2, 1, seed).match(/data-motif="(\d+)"/)![1];
    expect(neutral).toBe(coloured);
    motifs.add(neutral);
  }
  expect(motifs.size).toBe(8);
});

test("relief varies opacity and character weight, with both terrain and silhouettes", () => {
  const kinds = new Set<string>();
  let glyphs = "";
  for (let i = 0; i < 30; i++) {
    const svg = fallbackAscii(`relief-${i}`);
    kinds.add(svg.match(/data-relief="([a-z]+)"/)![1]);
    expect(new Set([...svg.matchAll(/opacity="([\d.]+)"/g)].map((m) => m[1])).size).toBeGreaterThan(5);
    glyphs += [...svg.matchAll(/<text[^>]+>(.)<\/text>/g)].map((m) => m[1]).join("");
  }
  expect(kinds).toEqual(new Set(["terrain", "silhouette"]));
  expect(glyphs).toMatch(/[AXOK]/);
  expect(glyphs).toMatch(/[ixvonz]/);
  expect(glyphs).toMatch(/[.,']/);
});
