import Fuse from "fuse.js";
import { synonymsOf, tagAncestors, tagColor } from "./tags";

/** A saved link as the graph needs it. `tags` are leaf paths in order; the first one sets the colour (D-11). */
export type GraphItem = { id: string; title: string; url: string; host: string; thumb: string | null; tags: string[]; note?: string | null; description?: string | null; /** Waiting for the AI to tag it (D-103). */ needsTag?: boolean; /** Saved at (ISO), for date searches. */ added?: string; /** Dead-link check result (D-106). */ health?: "ok" | "suspect" | "dead" | "unknown" };
export type GraphNode = { id: string; kind: "item" | "tag"; label: string; color: string; degree: number; item?: GraphItem; path?: string };
export type GraphLink = { source: string; target: string; kind: "tree" | "tag" | "manual" };

const MUTED = "rgb(247 244 237 / 0.4)";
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
  { name: "note", weight: 0.5 },
];
// Words that carry no meaning in "a card with an ascii bg"; dropping them lets sentences work as queries.
const STOP = new Set("a an the and or of for in on to with without my me i that this these those some any like from by at is are was it its show find look looking want something thing things which where".split(" "));

/** Meaningful words of a query: lowercase, split on anything that isn't a letter or digit, stop words dropped. */
export const queryWords = (query: string) => query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));

/**
 * Fuzzy search over title, tags, site, description and note (FR-21). Each meaningful word is matched on its own,
 * forgiving typos and expanded with synonyms ("movement" → motion, animated…); items matching the most words win,
 * along with those matching at least half as many (and at least two, when any match two). Null when the query is empty, an empty set when nothing matches.
 */
export function searchItems(items: GraphItem[], query: string): Set<string> | null {
  const words = queryWords(query);
  if (!words.length) return null;
  // Short words must be nearly exact ("ui" ≠ "ai"); longer ones forgive a typo or two.
  const strict = new Fuse(items, { keys: KEYS, threshold: 0.1, ignoreLocation: true });
  const loose = new Fuse(items, { keys: KEYS, threshold: 0.3, ignoreLocation: true });
  const hits = new Map<string, number>();
  for (const word of words) {
    const found = new Set<string>();
    for (const v of synonymsOf(word)) for (const r of (v.length <= 4 ? strict : loose).search(v)) found.add(r.item.id);
    for (const id of found) hits.set(id, (hits.get(id) ?? 0) + 1);
  }
  const best = Math.max(0, ...hits.values());
  // Keep links matching at least half as many words as the best, and never just one word when others match two or more.
  const floor = Math.max(Math.ceil(best / 2), Math.min(best, 2));
  return new Set([...hits].filter(([, n]) => n >= floor).map(([id]) => id));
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
