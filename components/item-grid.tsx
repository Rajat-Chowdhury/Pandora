"use client";

import { ReferenceCard } from "@/components/reference-card";
import type { GraphItem } from "@/lib/graph";

/** Search results as the same editable saved-resource cards the graph shows (D-419). */
export function ItemGrid({ items, rootColors, existingTags, onDelete }: { items: GraphItem[]; rootColors: [string, string][]; existingTags: string[]; onDelete: (item: GraphItem) => void }) {
  const roots = new Map(rootColors);
  return <ul aria-label="Search results" className="mx-auto grid max-w-6xl grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
    {items.map(item => <li key={item.id}><ReferenceCard item={item} roots={roots} editable existingTags={existingTags} onDelete={() => onDelete(item)} className="h-full" style={{ width: "100%", maxWidth: "none" }} /></li>)}
  </ul>;
}
