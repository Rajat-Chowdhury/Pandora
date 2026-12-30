"use client";

import { useEffect, useRef } from "react";
import { ReferenceCard } from "@/components/reference-card";
import type { GraphItem } from "@/lib/graph";

/** Every link (or the current search and filter) as the graph's cards without their Open button: the card is the link (D-440, D-442). */
export function ItemGrid({ items, rootColors, existingTags, currentId, onDelete }: { items: GraphItem[]; rootColors: [string, string][]; existingTags: string[]; /** Just saved, or the current search result: brought into view. */ currentId?: string | null; onDelete: (item: GraphItem) => void }) {
  const roots = new Map(rootColors);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!currentId) return;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    list.current?.querySelector(`[data-item="${CSS.escape(currentId)}"]`)?.scrollIntoView({ block: "center", behavior });
  }, [currentId]);
  if (!items.length) return <p className="pt-16 text-center text-sm text-ink-muted">No links here. Try another search or filter.</p>;
  return <ul ref={list} aria-label="Saved links" className="mx-auto grid max-w-[100rem] grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] items-start gap-x-1 gap-y-3">
    {items.map(item => <li key={item.id} data-item={item.id} className="relative"><ReferenceCard item={item} roots={roots} tile editable existingTags={existingTags} onDelete={() => onDelete(item)} data-current={item.id === currentId || undefined} style={{ width: "100%", maxWidth: "none" }} /></li>)}
  </ul>;
}
