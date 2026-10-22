"use client";

import { ReferenceCard } from "@/components/reference-card";
import type { GraphItem } from "@/lib/graph";

/** The same saved-resource card as graph previews, with details available through Edit. */
export function ItemGrid({ items, rootColors, onOpen, onDelete }: { items: GraphItem[]; rootColors: [string, string][]; onOpen: (item: GraphItem) => void; onDelete: (item: GraphItem) => void }) {
  const roots = new Map(rootColors);
  const tags = [...new Set(items.flatMap(item => item.tags))];
  if (!items.length) return <p role="status" className="py-24 text-center text-sm text-muted-foreground">No links match. Clear the search or filters to see everything.</p>;
  return <ul aria-label="Your inspirations" className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
    {items.map(item => <li key={item.id}><ReferenceCard item={item} roots={roots} editable existingTags={tags} onEdit={() => onOpen(item)} onDelete={() => onDelete(item)} className="h-full" style={{ width: "100%", maxWidth: "none" }} /></li>)}
  </ul>;
}
