import { expect, test } from "vitest";
import { imagePalette, thumbnailPalette, asciiArtwork } from "./ascii";

test("content background and foreground preserve blue/white and white/purple", () => {
  expect(imagePalette(new Uint8Array([20,80,240,20,80,240,255,255,255]),3,1)).toEqual({ background: "#1450f0", foreground: "#ffffff" });
  expect(imagePalette(new Uint8Array([255,255,255,255,255,255,112,72,160]),3,1)).toEqual({ background: "#ffffff", foreground: "#7048a0" });
});
test("flat images get a legible opposite and invalid RGB cannot be sampled", () => {
  expect(imagePalette(new Uint8Array([0,0,0]),1,1).foreground).toBe("#f7f4ed");
  expect(imagePalette(new Uint8Array([255,255,255]),1,1).foreground).toBe("#1c1c1c");
  expect(()=>imagePalette(new Uint8Array(2),1,1)).toThrow();
});
test("palette is decoded only from valid immutable thumbnail filenames", () => {
  expect(thumbnailPalette("u/item-1450f0-ffffff.webp")).toEqual({background:"#1450f0",foreground:"#ffffff"});
  expect(thumbnailPalette("u/item.webp")).toBeNull();
  expect(thumbnailPalette('u/item-red-url(evil).webp')).toBeNull();
});
test("thirteen approved artworks and crops are stable per item and contain only plain text", () => {
  const ids=new Set();for(let i=0;i<200;i++){const art=asciiArtwork('item-'+i);expect(art).toEqual(asciiArtwork('item-'+i));expect(art.text.split('\n')).toHaveLength(art.rows);expect(art.columns).toBe(120);expect(art.crop.zoom).toBeGreaterThan(0);expect(art.text).toMatch(/^[\x20-\x7e\n]+$/);ids.add(art.id);}expect(ids.size).toBe(13);
});
