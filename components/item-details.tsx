"use client";
import { refreshWorkspace } from "@/lib/tab-sync";

import { ExternalLink, Link2, Sparkles, X } from "lucide-react";
import { announceAiResult } from "@/lib/ai-notice";
import { retagWithAi } from "@/app/app/ai-actions";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {useResourceActions} from "@/components/offline-sync";
import { Breathe } from "@/components/ui/breathe";
import { LinkThumb } from "@/components/link-thumb";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { PopupBody } from "@/components/ui/popup-body";
import type { GraphItem } from "@/lib/graph";

type Props = {
  item: GraphItem | null;
  items: GraphItem[];
  links: { source: string; target: string }[];
  existingTags: string[];
  rootColors: [string, string][];
  onClose: () => void;
  /** Fly the graph to another link (from the "Linked to" list). */
  onShow: (id: string) => void;
};

/** Detail panel for one link (Phase 3 slice 2): title, note, tags, and manual links to other links ("Link to…"). */
export function ItemDetails({ item, ...rest }: Props) {
  return (
    <Sheet open={!!item} onOpenChange={(open) => !open && rest.onClose()}>
      <SheetContent className="w-full overflow-hidden gap-0 sm:max-w-md">{item && <Details key={item.id} item={item} {...rest} />}</SheetContent>
    </Sheet>
  );
}

function Details({ item, items, links, existingTags, rootColors, onShow }: Omit<Props, "item"> & { item: GraphItem }) {
  const {linkItems, setItemTags, unlinkItems, updateItem}=useResourceActions();
  const router = useRouter();
  const [title, setTitle] = useState(item.title);
  const [note, setNote] = useState(item.note ?? "");
  const [tags, setTags] = useState(item.tags);
  const [linking, setLinking] = useState(false);
  const [busy, start] = useTransition();
  const [retagging,setRetagging]=useState(false);
  const roots = new Map(rootColors);
  const byId = new Map(items.map((i) => [i.id, i]));
  const linked = links.flatMap((l) => (l.source === item.id ? [l.target] : l.target === item.id ? [l.source] : [])).flatMap((id) => byId.get(id) ?? []);
  const run = (fn: () => Promise<{ error: string } | object>, done?: string) =>
    start(async () => {
      const res = await fn();
      if ("error" in res) return void toast.error(res.error);
      if (done) toast("queued" in res ? "Edit queued for sync" : done);
      refreshWorkspace(router);
    });
  const saveText = (field: "title" | "note", value: string) => (field === "title" ? value.trim() !== item.title : value.trim() !== (item.note ?? "")) && run(() => updateItem(item.id, { [field]: value }));

  return (
    <>
      <SheetHeader>
        <SheetTitle>Link details</SheetTitle>
        <SheetDescription className="sr-only">Edit this link and connect it to others.</SheetDescription>
      </SheetHeader>
      <PopupBody className="space-y-5 px-4">
      <LinkThumb path={item.thumb} host={item.host} seed={item.id} />
      <div className="space-y-1.5">
        <label htmlFor="detail-title" className="text-xs text-muted-foreground">Title</label>
        <Input id="detail-title" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => saveText("title", title)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          {item.host} <ExternalLink aria-hidden className="size-3" />
        </a>
      </div>
      {item.description && <p className="text-sm leading-6 text-muted-foreground">{item.description}</p>}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground">Tags</p>
        <TagInput value={tags} onChange={setTags} existing={existingTags} rootColors={roots} />
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => { setRetagging(true); run(async () => { try { const result = await retagWithAi(item.id); announceAiResult(result); if ("tags" in result) setTags(result.tags); return result; } finally {setRetagging(false);} }, "Tags updated with AI"); }}>{retagging ? <Breathe size={16}/> : <Sparkles aria-hidden className="size-3.5" />}{retagging?"Retagging…":"Retag with AI"}</Button>
        {tags.join() !== item.tags.join() && (
          <Button size="sm" disabled={busy} onClick={() => run(() => setItemTags(item.id, tags), "Tags saved")}>
            Save tags
          </Button>
        )}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="detail-note" className="text-xs text-muted-foreground">Note</label>
        <Textarea id="detail-note" rows={3} value={note} placeholder="Why you saved it" onChange={(e) => setNote(e.target.value)} onBlur={() => saveText("note", note)} />
      </div>
      <section aria-labelledby="linked-heading" className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 id="linked-heading" className="font-sans text-xs text-muted-foreground">Linked to {linked.length ? `(${linked.length})` : ""}</h3>
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setLinking((v) => !v)} aria-expanded={linking}>
            <Link2 aria-hidden className="size-3.5" /> Link to…
          </Button>
        </div>
        {linking && (
          <Command className="rounded-lg border">
            <CommandInput placeholder="Find a link to connect…" autoFocus />
            <CommandList>
              <CommandEmpty>No links match.</CommandEmpty>
              {items
                .filter((i) => i.id !== item.id && !linked.includes(i))
                .map((i) => (
                  <CommandItem key={i.id} value={`${i.title} ${i.host} ${i.tags.join(" ")}`} onSelect={() => (setLinking(false), run(() => linkItems(item.id, i.id), `Linked to “${i.title}”`))}>
                    <span className="truncate">{i.title}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">{i.host}</span>
                  </CommandItem>
                ))}
            </CommandList>
          </Command>
        )}
        {linked.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {linked.map((l) => (
              <li key={l.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                <button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => onShow(l.id)}>
                  {l.title}
                </button>
                <Button variant="ghost" size="icon" className="size-7" aria-label={`Unlink “${l.title}”`} disabled={busy} onClick={() => run(() => unlinkItems(item.id, l.id), "Unlinked")}>
                  <X aria-hidden className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      </PopupBody>
    </>
  );
}
