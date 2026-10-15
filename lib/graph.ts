import Fuse from "fuse.js";
import { tagAncestors, tagColor } from "./tags";

/** A saved link as the graph needs it. `tags` are leaf paths in order; the first one sets the colour (D-11). */
export type GraphItem = { id: string; title: string; url: string; host: string; thumb: string | null; tags: string[]; note?: string | null; description?: string | null };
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

/** Fuzzy search over title, tags, site and note (FR-21); returns matching item ids, or null when the query is empty. */
export function searchItems(items: GraphItem[], query: string): Set<string> | null {
  const q = query.trim();
  if (!q) return null;
  // Strict enough that "scroll" doesn't match every note mentioning "Collect UI"; still forgives a typo.
  const fuse = new Fuse(items, {
    keys: [{ name: "title", weight: 3 }, { name: "tags", weight: 2 }, { name: "host", weight: 1 }, { name: "description", weight: 1 }, { name: "note", weight: 0.5 }],
    threshold: 0.2,
    ignoreLocation: true,
  });
  return new Set(fuse.search(q).map((r) => r.item.id));
}
