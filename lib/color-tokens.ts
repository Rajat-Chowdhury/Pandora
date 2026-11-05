// TS mirror of the colour tokens (D-427) for code that cannot read CSS variables: canvas paint, WebGL shaders,
// server routes, the web manifest and colours stored as data. app/colors.css is the source of truth;
// lib/color-tokens.test.ts fails if a primitive here drifts from it, so edit both together.

/** Layer 1: primitives, exactly as written in app/colors.css. */
export const primitives = {
  "neutral-50": "#f7f4ed",
  "neutral-950": "#1c1c1c",
  "neutral-1000": "#121211",
  "neutral-50-a40": "rgb(247 244 237 / 0.4)",
  "ice-200": "#80ebf3",
  "sky-400": "#41bafe",
  "blue-600": "#1279e6",
  "blue-800": "#013bb3",
  "rust-600": "#be4501",
  "lime-100": "#eef18c",
  "orange-400": "#ed8619",
  "gold-200": "#fec44c",
} as const;

/** Layer 2: semantic names for the primitives above (same meaning as the CSS tokens of the same name). */
export const color = {
  canvas: primitives["neutral-1000"],
  surface: primitives["neutral-950"],
  ink: primitives["neutral-50"],
  mark: primitives["neutral-50-a40"],
  brandIce: primitives["ice-200"],
  brandSky: primitives["sky-400"],
  brandBlue: primitives["blue-600"],
  brandDeep: primitives["blue-800"],
  brandRust: primitives["rust-600"],
  brandLime: primitives["lime-100"],
  brandOrange: primitives["orange-400"],
  brandGold: primitives["gold-200"],
  /** Fully transparent stop for shader colour arrays, which need a parsable colour rather than the CSS keyword. */
  shaderClear: "rgba(0,0,0,0)",
} as const;

/**
 * Root tag palette (docs/DESIGN_SYSTEM.md §5): equal-lightness OKLCH hues handed to new root tags.
 * The generated strings are stored in tags.color, so these numbers must not change.
 */
export const tagPalette = { lightness: 0.74, chroma: 0.14, depthStep: 0.06, hues: [25, 60, 95, 140, 175, 210, 245, 280, 315, 350] } as const;

export type ColorToken = { name: string; value: string; note?: string };
export type ColorTokenGroup = { title: string; note?: string; scope: string; tokens: ColorToken[] };

/** Reads app/colors.css into its layers and comment-titled groups, for the /tokens showcase. */
export function parseColorTokens(css: string) {
  const layers: { title: string; groups: ColorTokenGroup[] }[] = [];
  let scope = ":root";
  for (const line of css.split("\n")) {
    const text = line.trim();
    const layer = text.match(/^\/\* ── (\d · \w+)/);
    if (layer) { layers.push({ title: layer[1], groups: [] }); continue; }
    const groups = layers.at(-1)?.groups;
    if (!groups) continue;
    const selector = text.match(/^([^{}]+)\{$/);
    if (selector) {
      scope = selector[1].trim();
      if (groups.at(-1)?.tokens.length === 0) groups.at(-1)!.scope = scope;
      continue;
    }
    const comment = text.match(/^\/\*\s*(.+?)\s*\*\/$/);
    if (comment) {
      const [title, ...note] = comment[1].split(": ");
      groups.push({ title, note: note.join(": ") || undefined, scope, tokens: [] });
      continue;
    }
    const declaration = text.match(/^(--[\w-]+):\s*(.+?);\s*(?:\/\*\s*(.+?)\s*\*\/)?$/);
    if (!declaration) continue;
    let group = groups.at(-1);
    if (!group || group.scope !== scope) groups.push(group = { title: "Tokens", scope, tokens: [] });
    group.tokens.push({ name: declaration[1], value: declaration[2], note: declaration[3] });
  }
  return layers;
}
