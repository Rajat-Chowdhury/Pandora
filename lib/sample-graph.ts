import type { GraphItem } from "./graph";
import { rootColor } from "./tags";

export type SampleSeed = { url: string; title: string; description?: string; note?: string; siteName?: string; image?: string; visual?: string; colors?: string[]; tags: string[] };

/** The landing page's sample collection as graph items, with its own root colours. */
export function sampleGraph(seed: SampleSeed[]) {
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
