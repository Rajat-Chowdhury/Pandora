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
export const ROOT_HUES = [25, 60, 95, 140, 175, 210, 245, 280, 315, 350];
export const rootColor = (index: number) => `oklch(0.74 0.14 ${ROOT_HUES[index % ROOT_HUES.length]})`;

/** A tag's colour: its root's hue, 0.06 darker per level. Unknown roots fall back to muted cream. */
export function tagColor(path: string, rootColors: Map<string, string>): string {
  const [root, ...rest] = path.split("/");
  const base = rootColors.get(root);
  if (!base) return "rgb(247 244 237 / 0.4)";
  return base.replace(/oklch\(([\d.]+)/, (_, l) => `oklch(${(Number(l) - 0.06 * rest.length).toFixed(2)}`);
}
