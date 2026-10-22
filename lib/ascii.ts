import artworks from "./ascii-thumbnails.json";

export const ASCII_BACKGROUND = "#1c1c1c";
export const ASCII_FOREGROUND = "#f7f4ed";
export type ThumbnailPalette = { background: string; foreground: string };
export const NEUTRAL_PALETTE: ThumbnailPalette = { background: ASCII_BACKGROUND, foreground: ASCII_FOREGROUND };
export const asciiThumbSrc = (path: string) => "/api/thumbnail-ascii?path=" + encodeURIComponent(path) + "&v=5";

export function asciiArtwork(seed: string) {
  let hash = 0;
  for (const char of seed) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return artworks[hash % artworks.length];
}

/** Palette travels with the immutable image path, available before any image download. */
export function thumbnailPalette(path?: string | null): ThumbnailPalette | null {
  const match = path?.match(/-([0-9a-f]{6})-([0-9a-f]{6})\.webp$/i);
  return match ? { background: "#" + match[1], foreground: "#" + match[2] } : null;
}

/** Dominant colour plus a contrasting colour actually present in the source image. */
export function imagePalette(rgb: Uint8Array, width: number, height: number): ThumbnailPalette {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || rgb.length !== width * height * 3) throw new Error("Invalid RGB sample");
  const bins = new Map<string, { count: number; sum: number[] }>();
  for (let i = 0; i < rgb.length; i += 3) {
    const pixel = [rgb[i], rgb[i+1], rgb[i+2]];
    const key = pixel.map(v => Math.floor(v / 24)).join(",");
    const bin = bins.get(key) ?? { count: 0, sum: [0,0,0] };
    bin.count++; pixel.forEach((value, channel) => { bin.sum[channel] += value; }); bins.set(key, bin);
  }
  const colours = [...bins.values()].sort((a,b) => b.count-a.count).map(bin => ({ count: bin.count, rgb: bin.sum.map(v => Math.round(v/bin.count)) }));
  const background = colours[0].rgb;
  let foreground = background, distance = 0;
  for (const colour of colours) {
    if (colour.count < Math.max(1, width*height*0.005)) continue;
    const contrast = colour.rgb.reduce((sum,v,c) => sum + (v-background[c])**2, 0);
    if (contrast > distance) { distance = contrast; foreground = colour.rgb; }
  }
  const hex = (channels: number[]) => "#" + channels.map(v=>v.toString(16).padStart(2,"0")).join("");
  return { background: hex(background), foreground: distance < 3000 ? background.reduce((a,b)=>a+b)>384 ? ASCII_BACKGROUND : ASCII_FOREGROUND : hex(foreground) };
}
