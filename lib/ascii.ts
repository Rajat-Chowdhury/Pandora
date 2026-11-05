import artworks from "./ascii-thumbnails.json";
import { color } from "./color-tokens";

export const ASCII_BACKGROUND: string = color.surface;
export const ASCII_FOREGROUND: string = color.ink;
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

/** The image's colours, most common first: 4096 coarse bins averaged, so a gradient's shades stay close together. */
function colourBins(rgb: Uint8Array, width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || rgb.length !== width * height * 3) throw new Error("Invalid RGB sample");
  const bins = new Map<string, { count: number; sum: number[] }>();
  for (let i = 0; i < rgb.length; i += 3) {
    const pixel = [rgb[i], rgb[i+1], rgb[i+2]];
    const key = pixel.map(v => Math.floor(v / 24)).join(",");
    const bin = bins.get(key) ?? { count: 0, sum: [0,0,0] };
    bin.count++; pixel.forEach((value, channel) => { bin.sum[channel] += value; }); bins.set(key, bin);
  }
  return [...bins.values()].sort((a,b) => b.count-a.count).map(bin => ({ count: bin.count, rgb: bin.sum.map(v => Math.round(v/bin.count)) }));
}
const hex = (channels: number[]) => "#" + channels.map(v=>v.toString(16).padStart(2,"0")).join("");
const distance = (a: number[], b: number[]) => a.reduce((sum,v,c) => sum + (v-b[c])**2, 0);

/** Dominant colour plus a contrasting colour actually present in the source image. */
export function imagePalette(rgb: Uint8Array, width: number, height: number): ThumbnailPalette {
  const colours = colourBins(rgb, width, height);
  const background = colours[0].rgb;
  let foreground = background, contrast = 0;
  for (const colour of colours) {
    if (colour.count < Math.max(1, width*height*0.005)) continue;
    if (distance(colour.rgb, background) > contrast) { contrast = distance(colour.rgb, background); foreground = colour.rgb; }
  }
  return { background: hex(background), foreground: contrast < 3000 ? background.reduce((a,b)=>a+b)>384 ? ASCII_BACKGROUND : ASCII_FOREGROUND : hex(foreground) };
}

/** Up to five clearly different colours covering at least 2% of the image each, most common first (D-415). */
export function imageColours(rgb: Uint8Array, width: number, height: number): string[] {
  const picked: number[][] = [];
  for (const { count, rgb: colour } of colourBins(rgb, width, height)) {
    if (count < width*height*0.02 || picked.length === 5) break;
    if (picked.every(p => distance(p, colour) > 2500)) picked.push(colour);
  }
  return picked.map(hex);
}

/** A plain colour word for search ("blue", "coral"), from hue, saturation and lightness. */
export function colourName(value: string): string {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(value.slice(i, i+2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), light = (max + min) / 2, chroma = max - min;
  if (chroma < 0.08 || (chroma < 0.15 && (light < 0.15 || light > 0.9))) return light < 0.15 ? "black" : light > 0.85 ? "white" : "gray";
  const hue = (max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) * 60;
  if (light < 0.12) return "black";
  if (hue < 10 || hue >= 345) return light > 0.7 ? "pink" : light < 0.3 ? "maroon" : "red";
  if (hue < 40) return light < 0.35 ? "brown" : light > 0.75 ? "peach" : hue < 25 && light > 0.55 ? "coral" : "orange";
  if (hue < 65) return light < 0.35 ? "olive" : light > 0.8 ? "cream" : "yellow";
  if (hue < 160) return "green";
  if (hue < 195) return "teal";
  if (hue < 250) return light < 0.3 ? "navy" : "blue";
  if (hue < 290) return light > 0.65 ? "lavender" : "purple";
  return light > 0.6 ? "pink" : "magenta";
}

// A shade also answers to its base colour: "purple" finds lavender, "blue" finds navy.
const FAMILY: Record<string, string> = { lavender: "purple", magenta: "purple", navy: "blue", maroon: "red", coral: "orange", peach: "orange", cream: "yellow", olive: "green" };

/** Colour words for one link: its stored colours, else the two in an older thumbnail's filename (skipping the neutral fallback). */
export function colourWords(colors: string[] | null | undefined, thumb?: string | null): string[] {
  const palette = thumbnailPalette(thumb);
  const source = colors?.length ? colors : palette ? [palette.background, palette.foreground].filter(c => c !== ASCII_BACKGROUND && c !== ASCII_FOREGROUND) : [];
  return [...new Set(source.map(colourName).flatMap(name => FAMILY[name] ? [name, FAMILY[name]] : [name]))];
}
