import Fuse from "fuse.js";
import { sameWord, synonymsOf, tagAncestors, tagColor } from "./tags";
import { colourWords } from "./ascii";
import { color } from "./color-tokens";

/** A saved link as the graph needs it. `tags` are leaf paths in order; the first one sets the colour (D-11). */
export type GraphItem = { id: string; title: string; url: string; host: string; thumb: string | null; /** Curated remote image or video, loaded only on a focused card. */ preview?: string; tags: string[]; note?: string | null; description?: string | null; /** Waiting for the AI to tag it (D-103). */ needsTag?: boolean; /** Saved at (ISO), for date searches. */ added?: string; /** Dead-link check result (D-106). */ health?: "ok" | "suspect" | "dead" | "unknown"; /** Hearted on its card (D-211). */ favorite?: boolean; /** What it looks like, from the AI, and its dominant colours as hex (D-415). */ visual?: string | null; colors?: string[] | null };
export type GraphNode = { id: string; kind: "item" | "tag"; label: string; color: string; degree: number; item?: GraphItem; path?: string };
export type GraphLink = { source: string; target: string; kind: "tree" | "tag" | "manual" };

const MUTED = color.mark;
export const tagNodeId = (path: string) => `tag:${path}`;

/**
 * Items + tag tree → force-graph data (TECH_STACK "Graph shape"):
 * parent tag → child tag (tree), leaf tag → item (membership), item ↔ item (manual).
 */
export function buildGraph(
  items: GraphItem[],
  rootColors: Map<string, string>,
  manual: { source: string; target: string }[] = [],
  { showTags = true, showOrphans = true } = {},
) {
  const nodes = new Map<string, GraphNode>();
  const links: GraphLink[] = [];

  for (const item of items) {
    nodes.set(item.id, { id: item.id, kind: "item", label: item.title, degree: 0, item, color: item.tags[0] ? tagColor(item.tags[0], rootColors) : MUTED });
  }

  if (showTags) {
    const paths = new Set(items.flatMap((i) => i.tags.flatMap(tagAncestors)));
    for (const path of paths) {
      nodes.set(tagNodeId(path), { id: tagNodeId(path), kind: "tag", path, label: path.split("/").pop()!, degree: 0, color: tagColor(path, rootColors) });
      const parent = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : null;
      if (parent) links.push({ source: tagNodeId(parent), target: tagNodeId(path), kind: "tree" });
    }
    for (const item of items) for (const tag of item.tags) links.push({ source: tagNodeId(tag), target: item.id, kind: "tag" });
  }

  for (const { source, target } of manual) {
    if (nodes.has(source) && nodes.has(target)) links.push({ source, target, kind: "manual" });
  }

  for (const l of links) {
    nodes.get(l.source)!.degree++;
    nodes.get(l.target)!.degree++;
  }
  const kept = showOrphans ? [...nodes.values()] : [...nodes.values()].filter((n) => n.degree > 0);
  return { nodes: kept, links };
}

/** Node id → ids of its direct neighbours, for hover highlighting. */
export function neighbours(links: { source: string | { id?: string | number }; target: string | { id?: string | number } }[]) {
  const map = new Map<string, Set<string>>();
  const id = (end: string | { id?: string | number }) => String(typeof end === "object" ? end.id : end);
  for (const l of links) {
    const [a, b] = [id(l.source), id(l.target)];
    (map.get(a) ?? map.set(a, new Set()).get(a)!).add(b);
    (map.get(b) ?? map.set(b, new Set()).get(b)!).add(a);
  }
  return map;
}

const KEYS = [
  { name: "title", weight: 3 },
  { name: "tags", weight: 2 },
  { name: "host", weight: 1 },
  { name: "description", weight: 1 },
  { name: "visual", weight: 1 },
  { name: "colors", weight: 1, getFn: (i: GraphItem) => colourWords(i.colors, i.thumb) },
  { name: "note", weight: 0.5 },
];
// Words that carry no meaning in "a card with an ascii bg"; dropping them lets sentences work as queries.
const STOP = new Set("a an the and or of for in on to with without my me i that this these those some any like from by at is are was it its show find look looking want something thing things which where".split(" "));

/** Meaningful words of a query: lowercase, split on anything that isn't a letter or digit, stop words dropped. */
export const queryWords = (query: string) => query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));

const segments = (i: GraphItem) => i.tags.flatMap((t) => t.split("/"));

/**
 * Groups query words into concepts: "dark mode landing pages" → ["dark-mode", "landing-pages"] when a joined phrase is
 * one of your tags (or its synonym or near-typo, via `sameWord`); other words stay single.
 */
export function queryConcepts(words: string[], vocab: string[]) {
  const known = (c: string) => vocab.some((v) => sameWord(v, c)) || synonymsOf(c).length > 1;
  const out: string[] = [];
  for (let i = 0; i < words.length; ) {
    const n = [3, 2].find((len) => i + len <= words.length && known(words.slice(i, i + len).join("-")));
    out.push(n ? words.slice(i, i + n).join("-") : words[i]);
    i += n ?? 1;
  }
  return out;
}

/**
 * Search over your library (FR-21, D-151). A sentence becomes concepts (phrases that are tags count as one), and a link
 * must match every concept. A concept that is a tag matches links carrying it (or a synonym or near-typo of it) or
 * naming it in the title, so a word in a footnote can't light a link up. Other words are fuzzy-matched in titles,
 * tags, site and description (notes only near-exactly). Words found nowhere in the library are ignored, and if the
 * describing words empty a result the tags agree on, the tags alone decide. Null when the query is empty, an empty
 * set when nothing matches.
 */
export function searchItems(items: GraphItem[], query: string): Set<string> | null {
  const words = queryWords(query);
  if (!words.length) return null;
  const vocab = [...new Set(items.flatMap(segments))];
  const titles = new Fuse(items, { keys: ["title"], threshold: 0.1, ignoreLocation: true });
  // Short words must be nearly exact ("ui" ≠ "ai"); longer ones forgive a typo or two.
  const strict = new Fuse(items, { keys: KEYS, threshold: 0.1, ignoreLocation: true });
  const loose = new Fuse(items, { keys: KEYS.filter((k) => k.name !== "note"), threshold: 0.3, ignoreLocation: true });
  const sets = queryConcepts(words, vocab)
    .map((concept) => {
      const found = new Set<string>();
      const tag = vocab.some((v) => sameWord(v, concept));
      if (tag) {
        for (const i of items) if (segments(i).some((s) => sameWord(s, concept))) found.add(i.id);
        for (const r of titles.search(concept.replace(/-/g, " "))) found.add(r.item.id);
      } else
        for (const v of synonymsOf(concept)) {
          const text = v.replace(/-/g, " ");
          for (const r of (text.length <= 4 ? strict : loose).search(text)) found.add(r.item.id);
        }
      return { found, tag };
    })
    .filter(({ found }) => found.size); // a word that appears nowhere doesn't veto the rest
  const every = (list: typeof sets) => (list.length ? new Set([...list[0].found].filter((id) => list.every((c) => c.found.has(id)))) : new Set<string>());
  const all = every(sets);
  // Tags are what you meant; a describing word ("bento grids", "fintech apps") mustn't empty a result the tags agree on.
  const tags = sets.filter((c) => c.tag);
  return all.size || tags.length === sets.length ? all : every(tags);
}

/** For a search with no results: the same query with each unknown word swapped for the closest word in the library, if that finds something. */
export function didYouMean(items: GraphItem[], query: string): string | null {
  const vocab = [...new Set(items.flatMap((i) => [...i.tags.flatMap((t) => t.split(/[/-]/)), ...queryWords(i.title)]).filter((w) => w.length > 2))];
  const known = new Set(vocab);
  const near = new Fuse(vocab, { threshold: 0.45, includeScore: true });
  const words = queryWords(query);
  const guess = words.map((w) => (known.has(w) ? w : (near.search(w)[0]?.item ?? w))).join(" ");
  return guess !== words.join(" ") && searchItems(items, guess)?.size ? guess : null;
}
