import type { CSSProperties } from "react";
import { asciiArtwork, NEUTRAL_PALETTE, type ThumbnailPalette } from "@/lib/ascii";
import "./ascii-thumbnail.css";

/** Plain text is present on the first render, before any image can arrive. */
export function AsciiThumbnail({ seed, palette = NEUTRAL_PALETTE }: { seed: string; palette?: ThumbnailPalette }) {
  const art = asciiArtwork(seed), { zoom, x, y } = art.crop;
  const style = {
    backgroundColor: palette.background, color: palette.foreground,
    "--ascii-size": `calc(max(100cqw / ${art.columns * 0.55}, 100cqh / ${art.rows * 1.2}) * ${zoom / 100})`,
    "--ascii-x": `${x}%`, "--ascii-y": `${y}%`,
  } as CSSProperties;
  return <div aria-hidden data-ascii-thumbnail data-ascii-id={art.id} className="ascii-thumbnail" style={style}>
    <pre style={{ transform: `translate(-${x}%, -${y}%)` }}>{art.text}</pre>
  </div>;
}
