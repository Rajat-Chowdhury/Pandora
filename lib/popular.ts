import type { GraphItem } from "./graph";
import { rootColor } from "./tags";
import { normalizeUrl, parseUrl } from "./url";

export type PopularSeed = { url: string; title: string; description?: string; note?: string; siteName?: string; image?: string; visual?: string; colors?: string[]; tags: string[] };

/** Approved monthly discoveries lead; the curated launch collection fills out the graph. */
export function mergePopular(curated: PopularSeed[], published: PopularSeed[]): PopularSeed[] {
  const byUrl = new Map<string, PopularSeed>();
  for (const item of [...published, ...curated]) {
    const url = parseUrl(item.url);
    if (!url) continue;
    const key = normalizeUrl(url);
    const existing = byUrl.get(key);
    byUrl.set(key, existing ? { ...item, ...existing, visual: existing.visual ?? item.visual, colors: existing.colors ?? item.colors } : item);
  }
  return [...byUrl.values()];
}

/**
 * The Popular graph (D-73): the curated CollectUI set as read-only graph items, with its own root colours.
 * shortcut: a static file in the repo; move to a table when curation needs editing without a deploy.
 */
export function toPopular(seed: PopularSeed[]) {
  const items: GraphItem[] = seed.map((s) => ({
    id: s.url,
    title: s.title,
    url: s.url,
    host: new URL(s.url).hostname,
    thumb: null,
    preview: s.image,
    tags: s.tags,
    description: s.description,
    note: s.note?.replace(/\s*\[seed:[^\]]+\]/, ""),
    visual: s.visual,
    colors: s.colors,
  }));
  const roots = [...new Set(seed.flatMap((s) => s.tags.map((t) => t.split("/")[0])))];
  return { items, rootColors: roots.map((r, i): [string, string] => [r, rootColor(i)]) };
}
