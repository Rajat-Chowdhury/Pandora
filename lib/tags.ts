import { color, tagPalette } from "./color-tokens";

/** "Components / Animated Buttons" → "components/animated-buttons". Empty string when nothing usable is left. */
export function slugifyTagPath(input: string): string {
  return input
    .split("/")
    .map((part) =>
      part
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, ""),
    )
    .filter(Boolean)
    .join("/");
}

/** "a/b/c" → ["a", "a/b", "a/b/c"]: every node in the branch, root first. */
export function tagAncestors(path: string): string[] {
  const parts = path.split("/");
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
}

// G2 starter synonym groups; the first word names the branch (docs/LLM_TAGGING.md §4).
// shortcut: one fixed list for everyone; becomes the per-user tag_aliases table when rename/merge lands (Phase 4).
const SYNONYMS = [
  ["motion", "animation", "animate", "animated", "movement", "moving", "transition", "kinetic", "micro-interaction", "microinteraction"],
  ["typography", "type", "typeface", "font", "lettering", "text-style"],
  ["color", "colour", "palette", "colors", "colours", "color-palette"],
  ["illustration", "drawing", "artwork", "illustrated"],
  ["icon", "iconography", "pictogram"],
  ["layout", "grid", "composition"],
  ["dark-mode", "dark", "dark-theme", "night-mode", "darkmode"],
  ["3d", "three-d", "3-d"],
  ["landing", "landing-page", "homepage", "home-page"],
  ["dashboard", "admin-panel", "admin"],
  ["mobile", "mobile-app", "phone", "smartphone"],
  ["navigation", "nav", "navbar", "menu"],
  ["onboarding", "walkthrough", "first-run"],
  ["form", "input", "field"],
  ["pricing", "price", "plans", "price-table"],
  ["scroll", "scrolling", "scroll-effect"],
  ["shader", "webgl", "glsl"],
  ["button", "btn"],
  ["loading", "loader", "spinner", "skeleton"],
  ["background", "bg", "backdrop"],
];
const fold = (segment: string) => segment.replace(/-/g, "").replace(/s$/, ""); // G1: plurals, hyphens
const GROUP = new Map(SYNONYMS.flatMap((g) => g.map((w) => [fold(w), g] as const)));

 /** A word and its synonyms, for search: "movement" also finds "motion" and "animated". */
export const synonymsOf = (word: string) => GROUP.get(fold(word)) ?? [word];

/** Edits between two words, a swap of neighbours counting as one ("motoin" → "motion"). */
function editDistance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
// G3: typos, only for words long enough that one letter can't be a different word ("ai" vs "ui").
const typo = (a: string, b: string) => a[0] === b[0] && Math.min(a.length, b.length) >= 5 && editDistance(a, b) <= (Math.max(a.length, b.length) >= 8 ? 2 : 1);

/**
 * The tag a new `path` should really be, so similar words never grow separate branches: an existing tag that is the
 * same word (G1 plural/hyphen), a synonym (G2) or a typo (G3); otherwise `path` with synonyms folded to the group's
 * name ("movement" → "motion"). A bare word may match an existing tag under any parent ("button" → "components/button").
 */
export function canonicalTag(path: string, existing: string[]): string {
  const segs = path.split("/");
  const parent = segs.length > 1 ? canonicalTag(segs.slice(0, -1).join("/"), existing) : "";
  const leaf = fold(segs[segs.length - 1]);
  const group = GROUP.get(leaf);
  const same = (tag: string) => {
    const other = fold(tag.slice(tag.lastIndexOf("/") + 1));
    return other === leaf || (!!group && GROUP.get(other) === group) || typo(other, leaf);
  };
  const parentOf = (tag: string) => tag.slice(0, Math.max(tag.lastIndexOf("/"), 0));
  const hit = existing.find((t) => parentOf(t) === parent && same(t)) ?? (parent ? undefined : existing.find(same));
  if (hit) return hit;
  const name = group ? group[0] : segs[segs.length - 1];
  return parent ? `${parent}/${name}` : name;
}

/** Root tag hues from docs/DESIGN_SYSTEM.md §5, handed out in order. */
export const ROOT_HUES = tagPalette.hues;
/** The first 10 roots use the design-system hues; after that each new root gets a fresh hue by the golden angle (D-156), so no two roots repeat. */
export const rootColor = (index: number) => `oklch(${tagPalette.lightness} ${tagPalette.chroma} ${index < ROOT_HUES.length ? ROOT_HUES[index] : Math.round((ROOT_HUES[0] + 18 + (index - ROOT_HUES.length) * 137.508) % 360)})`;

/** A tag's colour: its root's hue, 0.06 darker per level. Unknown roots fall back to muted cream. */
export function tagColor(path: string, rootColors: Map<string, string>): string {
  const [root, ...rest] = path.split("/");
  const base = rootColors.get(root);
  if (!base) return color.mark;
  return base.replace(/oklch\(([\d.]+)/, (_, l) => `oklch(${(Number(l) - tagPalette.depthStep * rest.length).toFixed(2)}`);
}

/** Two words that mean the same tag: plural/hyphen variants, synonyms or a typo (G1–G3). */
export function sameWord(a: string, b: string) {
  const x = fold(a), y = fold(b);
  const group = GROUP.get(x);
  return x === y || (!!group && GROUP.get(y) === group) || typo(x, y);
}

/**
 * Tag hygiene (G7, D-147): pairs of your tags that look like the same thing, each with the suggested merge direction
 * (into the one with more links). Same-named tags under different parents ("ios/nav", "web/nav") are left alone.
 */
export function suspectPairs(paths: string[], count: (path: string) => number = () => 0) {
  const parent = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
  const leaf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
  const pairs: { from: string; into: string }[] = [];
  for (let i = 0; i < paths.length; i++)
    for (let j = i + 1; j < paths.length; j++) {
      const a = paths[i], b = paths[j];
      if (a.startsWith(`${b}/`) || b.startsWith(`${a}/`)) continue;
      if (parent(a) !== parent(b) && parent(a) && parent(b)) continue;
      if (!sameWord(leaf(a), leaf(b))) continue;
      pairs.push(count(a) > count(b) ? { from: b, into: a } : { from: a, into: b });
    }
  return pairs;
}
