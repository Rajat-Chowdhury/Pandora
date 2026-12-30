"use client";

import { useEffect, useRef } from "react";
import { ReferenceCard } from "@/components/reference-card";
import type { GraphItem } from "@/lib/graph";

/** Every link (or the current search and filter) as the same editable cards the graph shows (D-419, D-440). */
export function ItemGrid({ items, rootColors, existingTags, currentId, onDelete }: { items: GraphItem[]; rootColors: [string, string][]; existingTags: string[]; /** Just saved, or the current search result: brought into view. */ currentId?: string | null; onDelete: (item: GraphItem) => void }) {
  const roots = new Map(rootColors);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!currentId) return;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    list.current?.querySelector(`[data-item="${CSS.escape(currentId)}"]`)?.scrollIntoView({ block: "center", behavior });
  }, [currentId]);
  if (!items.length) return <p className="pt-16 text-center text-sm text-ink-muted">No links here. Try another search or filter.</p>;
  return <ul ref={list} aria-label="Saved links" className="mx-auto grid max-w-6xl grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
    {items.map(item => <li key={item.id} data-item={item.id}><ReferenceCard item={item} roots={roots} editable existingTags={existingTags} onDelete={() => onDelete(item)} className={`h-full [&>[data-card-actions]]:mt-auto [&>[data-card-actions]]:pt-2 ${item.id === currentId ? "border-ink-muted" : ""}`} style={{ width: "100%", maxWidth: "none" }} /></li>)}
  </ul>;
}
