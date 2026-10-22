import { asciiArtwork, NEUTRAL_PALETTE, thumbnailPalette, type ThumbnailPalette } from "./ascii";

/** Bake text synchronously once for a graph node; no image decoding or per-frame glyph work. */
export function asciiCanvas(seed: string, path: string | null, width: number, height: number, palette: ThumbnailPalette = thumbnailPalette(path) ?? NEUTRAL_PALETTE) {
  const art = asciiArtwork(seed), canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.beginPath(); ctx.roundRect(0, 0, width, height, width * (1.5 / 22)); ctx.clip();
  ctx.fillStyle = palette.background; ctx.fillRect(0, 0, width, height);
  ctx.font = '10px Consolas,"Courier New",monospace';
  const characterWidth = ctx.measureText("0").width;
  const scale = Math.max(width / (art.columns * characterWidth), height / (art.rows * 12)) * art.crop.zoom / 100;
  const textWidth = art.columns * characterWidth * scale, textHeight = art.rows * 12 * scale;
  const left = (width - textWidth) * art.crop.x / 100, top = (height - textHeight) * art.crop.y / 100;
  const gradient = ctx.createLinearGradient(left, 0, left + textWidth, 0);
  gradient.addColorStop(0, "transparent"); gradient.addColorStop(0.03, palette.foreground);
  gradient.addColorStop(0.97, palette.foreground); gradient.addColorStop(1, "transparent");
  ctx.fillStyle = gradient; ctx.font = `${10 * scale}px Consolas,"Courier New",monospace`; ctx.textBaseline = "top";
  art.text.split("\n").forEach((row, index) => {
    ctx.globalAlpha = Math.min(1, (index + 0.5) / (art.rows * 0.03), (art.rows - index - 0.5) / (art.rows * 0.03));
    ctx.fillText(row, left, top + index * 12 * scale);
  });
  return canvas;
}
