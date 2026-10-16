import type { GraphItem } from "./graph";
import { rootColor } from "./tags";

export type PopularSeed = { url: string; title: string; description?: string; note?: string; siteName?: string; image?: string; tags: string[] };

/**
 * The Popular graph (D-73): the curated CollectUI set as read-only graph items, with its own root colours.
 * shortcut: a static file in the repo, no thumbnails (most CollectUI previews are videos); move to a table when curation needs editing without a deploy.
 */
export function toPopular(seed: PopularSeed[]) {
  const items: GraphItem[] = seed.map((s) => ({
    id: s.url,
    title: s.title,
    url: s.url,
    host: new URL(s.url).hostname,
    thumb: null,
    tags: s.tags,
    description: s.description,
    note: s.note?.replace(/\s*\[seed:[^\]]+\]/, ""),
  }));
  const roots = [...new Set(seed.flatMap((s) => s.tags.map((t) => t.split("/")[0])))];
  return { items, rootColors: roots.map((r, i): [string, string] => [r, rootColor(i)]) };
}
