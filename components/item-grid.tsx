"use client";

import { useEffect, useRef } from "react";
import { ReferenceCard } from "@/components/reference-card";
import type { GraphItem } from "@/lib/graph";

/** Every link (or the current search and filter) as a wall of pictures with the graph card's actions (D-440, D-441). */
export function ItemGrid({ items, rootColors, existingTags, currentId, onDelete }: { items: GraphItem[]; rootColors: [string, string][]; existingTags: string[]; /** Just saved, or the current search result: brought into view. */ currentId?: string | null; onDelete: (item: GraphItem) => void }) {
  const roots = new Map(rootColors);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!currentId) return;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    list.current?.querySelector(`[data-item="${CSS.escape(currentId)}"]`)?.scrollIntoView({ block: "center", behavior });
  }, [currentId]);
  if (!items.length) return <p className="pt-16 text-center text-sm text-ink-muted">No links here. Try another search or filter.</p>;
  return <ul ref={list} aria-label="Saved links" className="mx-auto grid max-w-[100rem] grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] items-start gap-4 lg:gap-5">
    {items.map(item => <li key={item.id} data-item={item.id} className="relative aspect-[1.6]"><ReferenceCard item={item} roots={roots} tile editable existingTags={existingTags} onDelete={() => onDelete(item)} data-current={item.id === currentId || undefined} style={{ width: "100%", maxWidth: "none" }} /></li>)}
  </ul>;
}
