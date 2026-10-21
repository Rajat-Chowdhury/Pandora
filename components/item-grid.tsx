"use client";

import { ExternalLink, Trash2 } from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { LinkThumb } from "@/components/link-thumb";
import { TagChip } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import type { GraphItem } from "@/lib/graph";
import { tagColor } from "@/lib/tags";

/**
 * Card grid over the same filtered set as the graph (Phase 4, D-146). Fully keyboard and screen-reader usable:
 * each card's title opens the detail panel (edit title, note, tags, links), Open goes to the site, Delete has Undo.
 */
export function ItemGrid({ items, rootColors, onOpen, onDelete }: { items: GraphItem[]; rootColors: [string, string][]; onOpen: (item: GraphItem) => void; onDelete: (item: GraphItem) => void }) {
  const roots = new Map(rootColors);
  if (!items.length) return <p role="status" className="py-24 text-center text-sm text-muted-foreground">No links match. Clear the search or filters to see everything.</p>;
  return (
    <ul aria-label="Your inspirations" className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
      {items.map((item) => (
        <li key={item.id} className="reference-card card-glow relative group flex flex-col gap-2 rounded-xl border bg-card p-2">
          <LinkThumb path={item.thumb} host={item.host} seed={item.id} />
          <div className="min-w-0 flex-1 space-y-1 px-1">
            <div className="flex items-start gap-1">
              <h3 className="min-w-0 flex-1 text-sm leading-snug">
                <button type="button" className="line-clamp-2 text-left hover:underline" onClick={() => onOpen(item)}>
                  {item.title}
                </button>
              </h3>
              <div className="-mr-1 -mt-1 shrink-0"><FavoriteButton itemId={item.id} title={item.title} favorite={item.favorite} /></div>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {item.host}
              {item.health === "dead" && <span className="text-destructive"> · looks dead</span>}
            </p>
            {item.tags.length > 0 ? (
              <ul aria-label="Tags" className="flex flex-wrap gap-1 pt-1">
                {item.tags.map((t) => (
                  <li key={t}><TagChip name={t} color={tagColor(t, roots)} /></li>
                ))}
              </ul>
            ) : (
              <p className="pt-1 text-[11px] text-muted-foreground">{item.needsTag ? "Waiting for your AI to tag it" : "Untagged"}</p>
            )}
          </div>
          <div className="flex gap-1 px-1 pb-1">
            <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Open “${item.title}”`} className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs hover:bg-foreground/5">
              Open <ExternalLink aria-hidden className="size-3" />
            </a>
            <Button variant="ghost" size="icon" className="size-8" aria-label={`Delete “${item.title}”`} title="Delete (you can undo)" onClick={() => onDelete(item)}>
              <Trash2 aria-hidden className="size-3.5" />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
