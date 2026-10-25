"use client";
import { refreshWorkspace } from "@/lib/tab-sync";

import { ArrowRight, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { mergeTag, renameTag } from "@/app/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PopupBody } from "@/components/ui/popup-body";
import type { GraphItem } from "@/lib/graph";
import { suspectPairs, tagColor } from "@/lib/tags";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; tags: string[]; items: GraphItem[]; rootColors: [string, string][] };

/** Manage tags (Phase 4, D-147): suspected duplicates with one-click merge, then every tag with rename and merge. */
export function TagManager({ open, onOpenChange, tags, items, rootColors }: Props) {
  const router = useRouter();
  const roots = new Map(rootColors);
  const [busy, start] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  // Links per tag, counting its children too, so merge suggestions point at the busier branch.
  const count = useMemo(() => {
    const c = new Map<string, number>();
    for (const i of items) for (const t of new Set(i.tags.flatMap((p) => p.split("/").map((_, k, a) => a.slice(0, k + 1).join("/"))))) c.set(t, (c.get(t) ?? 0) + 1);
    return c;
  }, [items]);
  const sorted = useMemo(() => [...tags].sort(), [tags]);
  const pairs = useMemo(() => suspectPairs(sorted, (p) => count.get(p) ?? 0), [sorted, count]);

  const run = (fn: () => Promise<{ error: string } | { ok: true }>, done: string) =>
    start(async () => {
      if(!navigator.onLine)return void toast.error("Tag renaming and merging need a connection. Your draft is kept open.");
      const res = await fn().catch(()=>({error:"Couldn't reach Pandora. Your draft is kept open."}));
      if ("error" in res) return void toast.error(res.error);
      toast.success(done);
      setEditing(null);
      refreshWorkspace(router);
    });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-hidden gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Manage tags</SheetTitle>
          <SheetDescription>Rename or merge tags. A merged name is remembered, so it folds into the right tag next time.</SheetDescription>
        </SheetHeader>
        <PopupBody className="space-y-6 px-4">
          {pairs.length > 0 && (
            <section aria-labelledby="dupes" className="space-y-2">
              <h3 id="dupes" className="text-xs text-muted-foreground">Look like the same tag</h3>
              <ul className="divide-y rounded-lg border">
                {pairs.map(({ from, into }) => (
                  <li key={`${from}>${into}`} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">{from}</span>
                    <ArrowRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{into}</span>
                    <Button size="sm" variant="outline" disabled={busy} aria-label={`Merge ${from} into ${into}`} onClick={() => run(() => mergeTag(from, into), `Merged ${from} into ${into}`)}>
                      Merge
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="all-tags" className="space-y-2">
            <h3 id="all-tags" className="text-xs text-muted-foreground">All tags ({sorted.length})</h3>
            <ul className="divide-y rounded-lg border">
              {sorted.map((t) => (
                <li key={t} className="space-y-2 px-3 py-2 text-sm">
                  <div className="flex items-center gap-2" style={{ paddingLeft: `${(t.split("/").length - 1) * 12}px` }}>
                    <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: tagColor(t, roots) }} />
                    <span className="min-w-0 flex-1 truncate">{t}</span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">{count.get(t) ?? 0}</span>
                    <Button variant="ghost" size="icon" className="size-7" aria-label={`Rename or merge ${t}`} aria-expanded={editing === t} onClick={() => (setEditing(editing === t ? null : t), setDraft(t))}>
                      <Pencil aria-hidden className="size-3.5" />
                    </Button>
                  </div>
                  {editing === t && (
                    <form
                      className="space-y-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        run(() => renameTag(t, draft), `Renamed to ${draft}`);
                      }}
                    >
                      <label htmlFor={`rename-${t}`} className="text-xs text-muted-foreground">New name (an existing name merges them)</label>
                      <div className="flex gap-2">
                        <Input id={`rename-${t}`} value={draft} onChange={(e) => setDraft(e.target.value)} className="h-8" autoFocus />
                        <Button type="submit" size="sm" disabled={busy || !draft.trim() || draft.trim() === t}>Rename</Button>
                      </div>
                      <label className="block space-y-1 text-xs text-muted-foreground">
                        <span>Or merge into</span>
                        <select
                          className="h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm text-foreground"
                          value=""
                          disabled={busy}
                          onChange={(e) => e.target.value && run(() => mergeTag(t, e.target.value), `Merged ${t} into ${e.target.value}`)}
                        >
                          <option value="">Pick a tag…</option>
                          {sorted.filter((o) => o !== t && !o.startsWith(`${t}/`)).map((o) => (
                            <option key={o} value={o}>{o}</option>
                          ))}
                        </select>
                      </label>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </PopupBody>
      </SheetContent>
    </Sheet>
  );
}
