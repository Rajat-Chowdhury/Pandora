"use client";

import { useTransition, type ComponentProps, type ReactNode } from "react";
import { ExternalLink, Plus } from "lucide-react";
import { LinkThumb } from "@/components/link-thumb";
import { TagChip } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import type { GraphItem } from "@/lib/graph";
import { tagColor } from "@/lib/tags";

/** One resource-card presentation for live graph popups and local landing scenes. */
export function ReferenceCard({ item, roots, headerActions, tagContent, actions, onReady, floating = false, glow = true, ...props }: Omit<ComponentProps<"div">, "children"> & {
  item: GraphItem;
  roots: Map<string, string>;
  headerActions?: ReactNode;
  tagContent?: ReactNode;
  actions?: ReactNode;
  onReady?: (image: HTMLImageElement | HTMLVideoElement) => void;
  floating?: boolean;
  glow?: boolean;
}) {
  return <div {...props} aria-label={item.title} className={`reference-card ${glow ? "card-glow " : ""}${floating ? "pointer-events-auto absolute top-0 left-0 z-20 max-h-[calc(100%-1.5rem)] overflow-y-auto overscroll-contain" : "relative"} flex w-72 max-w-[calc(100%-1.5rem)] flex-col gap-3 rounded-xl border bg-popover p-3 shadow-lg *:shrink-0 ${props.className ?? ""}`}>
    <LinkThumb key={item.id} path={item.thumb} src={item.preview} host={item.host} seed={item.id} onReady={onReady} />
    <div className="flex items-start gap-2 px-1">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="line-clamp-2 text-sm leading-snug">{item.title}</p>
        <p className="text-xs text-muted-foreground">{item.host}</p>
      </div>
      {headerActions}
    </div>
    {tagContent ?? <ReferenceTags tags={item.tags} roots={roots} />}
    <div data-card-actions className="flex gap-2">
      <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-foreground text-sm text-background shadow-inset">Open <ExternalLink aria-hidden className="size-3.5" /></a>
      {actions}
    </div>
  </div>;
}

export function ReferenceTags({ tags, roots }: { tags: string[]; roots: Map<string, string> }) {
  if (!tags.length) return null;
  return <ul aria-label="Tags" className="flex flex-wrap gap-1 px-1">{tags.map(name => <li key={name}><TagChip name={name} color={tagColor(name, roots)} /></li>)}</ul>;
}

export function AddToMine({ onAdd }: { onAdd: () => Promise<void> }) {
  const [adding, startAdding] = useTransition();
  return <Button variant="outline" size="sm" className="w-full gap-1.5" disabled={adding} onClick={() => startAdding(onAdd)}><Plus aria-hidden className="size-3.5" />{adding ? "Adding…" : "Add to mine"}</Button>;
}
