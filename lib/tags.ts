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
