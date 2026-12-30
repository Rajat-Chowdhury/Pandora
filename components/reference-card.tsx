"use client";
import { refreshWorkspace } from "@/lib/tab-sync";

import { useEffect, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { ExternalLink, MoreVertical, Pencil, Sparkles, Trash2 , RotateCcw } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { undoToastOptions } from "@/lib/undo-toast";
import {useResourceActions} from "@/components/offline-sync";
import {RetagButton,useRetag} from "@/components/retag-button";
import {DropdownMenuContent,DropdownMenuItem} from "@/components/ui/dropdown-menu";
import { FavoriteButton, FavoriteToggle } from "@/components/favorite-button";
import { TagInput } from "@/components/tag-input";
import { LinkThumb } from "@/components/link-thumb";
import { TagChip } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import { PopupBody } from "@/components/ui/popup-body";
import "./reference-card.css";
import type { GraphItem } from "@/lib/graph";
import { tagColor } from "@/lib/tags";

/** One resource-card presentation for live graph popups and local landing scenes. */
export function ReferenceCard({ item, roots, headerActions, favoriteAction, onReady, floating = false, tile = false, editable = false, existingTags = [], onSaved, onDelete, onEdit, onSaveTags, onRetag, ...props }: Omit<ComponentProps<"div">, "children"> & {
  item: GraphItem;
  roots: Map<string, string>;
  headerActions?: ReactNode;
  favoriteAction?: ReactNode;
  onReady?: (image: HTMLImageElement | HTMLVideoElement) => void;
  floating?: boolean;
  /** The grid's picture-first tile: details and actions rise over the picture on hover or focus (D-441). */
  tile?: boolean;
  editable?: boolean;
  existingTags?: string[];
  onSaved?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
  onSaveTags?: (tags: string[]) => Promise<{ ok: true } | { error: string }>;
  onRetag?: () => Promise<{ tags: string[] } | { error: string }>;
}) {
  const {setItemTags}=useResourceActions();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.tags);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const {run:runRetag,retagging,stopping}=useRetag(item.id,onRetag);
  const editor = useRef<HTMLFieldSetElement>(null);
  const edit = () => { if (onEdit) onEdit(); else { setDraft(item.tags); setError(""); setEditing(true); } };
  const persistTags = onSaveTags ?? ((tags: string[]) => setItemTags(item.id, tags));
  useEffect(() => {
    if (!editing) return;
    const frame = requestAnimationFrame(() => {
      editor.current?.querySelector("input")?.focus({ preventScroll: true });
      if (tile) editor.current?.closest(".reference-card")?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [editing, tile]);
  const restore = async () => {
    const result = await persistTags(item.tags).catch(() => ({ error: "Couldn't restore tags. Try again." }));
    if ("error" in result) return void toast.error(result.error);
    toast.success("Tags restored", { icon: <RotateCcw aria-hidden className="size-4" /> }); if (!onSaveTags) refreshWorkspace(router);
  };
  const save = () => start(async () => {
    try {
      const result = await persistTags(draft);
      if ("error" in result) { setError(result.error); return; }
      setEditing(false); onSaved?.(); if (!onSaveTags) refreshWorkspace(router);
      toast.success("queued" in result ? "Tag edit queued for sync" : draft.length ? "Tags updated" : "Tags removed", { ...undoToastOptions(), action: { label: "Undo", onClick: restore } });
    } catch { setError("Couldn't save tags. Try again."); }
  });
  const retag = () => void runRetag(tags => {
    setDraft(tags); setEditing(false); onSaved?.(); if (!onRetag) refreshWorkspace(router);
    toast.success(`Tagged with AI: ${tags.join(", ")}`, { ...(item.tags.length ? undoToastOptions() : {duration:10_000}), action: item.tags.length ? { label: "Undo", onClick: restore } : undefined });
  });
  const retagButton=<RetagButton retagging={retagging} stopping={stopping} onClick={retag} disabled={saving}/>;
  const favorite = favoriteAction ?? (editable ? <FavoriteButton itemId={item.id} title={item.title} favorite={item.favorite} /> : null);
  const picture = <div data-card-image className="relative"><LinkThumb key={item.id} path={item.thumb} src={item.preview} host={item.host} seed={item.id} onReady={onReady} />{favorite && <div className="absolute top-2 right-2">{favorite}</div>}</div>;
  const menu = editable ? <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild><Button variant="ghost" size="icon" className="shrink-0" aria-label={`Options for ${item.title}`}><MoreVertical aria-hidden className="size-4" /></Button></DropdownMenu.Trigger>
        <DropdownMenu.Portal><DropdownMenuContent onEscapeKeyDown={event => event.stopPropagation()} className="min-w-44">
          {editable && <DropdownMenuItem disabled={saving || retagging} onSelect={edit}><Pencil aria-hidden className="size-4" />Edit</DropdownMenuItem>}
          {editable && <DropdownMenuItem disabled={saving || stopping} onSelect={retag}><Sparkles aria-hidden className="size-4" />{retagging?"Cancel retagging":"Retag with AI"}</DropdownMenuItem>}
          {onDelete && <DropdownMenuItem disabled={saving || retagging} onSelect={onDelete} className="text-danger"><Trash2 aria-hidden className="size-4" />Delete</DropdownMenuItem>}
        </DropdownMenuContent></DropdownMenu.Portal>
      </DropdownMenu.Root> : null;
  const heading = <div data-card-heading className="flex items-start gap-2 px-1">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="line-clamp-2 text-sm leading-snug">{item.title}</p>
        <p className="text-xs text-ink-muted">{item.host}</p>
      </div>
      {headerActions}
      {!editing && menu && <div className="-mt-1 -mr-1 shrink-0">{menu}</div>}
    </div>;
  const tags = editable ? editing ? <fieldset ref={editor} disabled={saving} data-card-editing className="min-w-0 space-y-3 px-1">
    <p className="text-xs text-ink-muted">Edit tags</p>
    <fieldset disabled={retagging}><TagInput label="Edit tags" value={draft} onChange={setDraft} existing={existingTags} rootColors={roots} /></fieldset>
    {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    <div>{retagButton}</div><div className="grid grid-cols-2 gap-2"><Button variant="outline" size="sm" disabled={retagging} onClick={() => { setDraft(item.tags); setEditing(false); setError(""); }}>Cancel</Button><Button size="sm" disabled={retagging || draft.join() === item.tags.join()} onClick={save}>{saving ? "Saving…" : "Save tags"}</Button></div>
  </fieldset> : item.tags.length ? <ReferenceTags tags={item.tags} roots={roots} onEdit={edit} /> : <div className="flex items-center gap-2"><Button variant="ghost" size="sm" disabled={retagging} onClick={edit}>Add tags</Button>{!retagging && <RetagButton compact retagging={false} stopping={false} disabled={saving} onClick={retag} label="Tag with AI"/>}</div> : <ReferenceTags tags={item.tags} roots={roots} />;
  const health = !editable ? null : item.health === "dead" ? "This link looks dead: it wasn't found on two checks a day apart." : item.health === "suspect" ? "This link didn't answer the last check. It's re-checked tomorrow." : null;
  if (tile && !editing) return <div {...props} aria-label={item.title} className={`reference-card reference-tile ${props.className ?? ""}`}>
    <LinkThumb key={item.id} path={item.thumb} src={item.preview} host={item.host} seed={item.id} onReady={onReady} className="rounded-none border-0" />
    <a href={item.url} target="_blank" rel="noopener noreferrer" className="absolute inset-0 rounded-[inherit]" aria-label={`Open ${item.title}`} />
    {health && <p className="pointer-events-none absolute top-3 left-3 rounded-full bg-glass px-2 py-0.5 text-[11px] leading-4 text-danger">{item.health === "dead" ? "Dead link" : "Not answering"}<span className="sr-only">. {health}</span></p>}
    {favorite && <div data-tile-favorite data-on={item.favorite || undefined} className="absolute top-2 right-2">{favorite}</div>}
    <div data-tile-details data-busy={retagging || undefined}>
      <div className="min-w-0">
        <p className="truncate text-sm leading-snug">{item.title}</p>
        <div className="mt-1 flex min-h-6 items-center gap-2">
          <p className="min-w-0 max-w-1/2 shrink-0 truncate text-xs text-ink-muted">{item.host}</p>
          <div data-tile-tags className="min-w-0 flex-1">{retagging ? retagButton : tags}</div>
        </div>
      </div>
      <div data-tile-actions className="flex items-center gap-2">
        <span aria-hidden data-tile-open className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink text-sm text-canvas">Open <ExternalLink className="size-3.5" /></span>
        {menu}
      </div>
    </div>
  </div>;
  const content = <>{picture}{heading}{retagging && !editing && retagButton}{health && <p className="px-1 text-xs text-danger">{health}</p>}{tags}</>;
  return <div {...props} aria-label={item.title} className={`reference-card ${floating ? "pointer-events-auto absolute top-0 left-0 z-20 max-h-[calc(100%-1.5rem)] overflow-hidden overscroll-contain" : "relative"} flex w-72 max-w-[calc(100%-1.5rem)] flex-col gap-2 rounded-xl border bg-surface-raised p-3 shadow-lg *:shrink-0 ${props.className ?? ""}`}>
    {floating ? <PopupBody className="reference-card-body space-y-2 p-0" style={{ flex: "0 1 auto", maskImage: "none" }}>{content}</PopupBody> : content}
    {!editing && <div data-card-actions className={`flex shrink-0 items-center gap-2 ${editable && item.tags.length ? "mt-2" : ""}`}>
      <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-ink text-sm text-canvas shadow-inset">Open <ExternalLink aria-hidden className="size-3.5" /></a>
    </div>}
  </div>;
}

export function ReferenceTags({ tags, roots, onEdit }: { tags: string[]; roots: Map<string, string>; onEdit?: () => void }) {
  if (!tags.length) return null;
  return <ul aria-label="Tags" className="flex flex-wrap gap-1 px-1">{tags.map(name => <li key={name} className="flex items-center">{onEdit ? <button type="button" className="inline-flex min-h-6 items-center rounded-full" aria-label={`Edit tag ${name}`} onClick={onEdit}><TagChip name={name} color={tagColor(name, roots)} /></button> : <TagChip name={name} color={tagColor(name, roots)} />}</li>)}</ul>;
}

/** The same saved-card controls, with all demonstration edits kept in this component. */
export function DemoReferenceCard({ item, ...props }: ComponentProps<typeof ReferenceCard>) {
  const [tags, setTags] = useState(item.tags);
  const [favorite, setFavorite] = useState(false);
  return <ReferenceCard {...props} item={{ ...item, tags }} editable favoriteAction={<FavoriteToggle title={item.title} on={favorite} onToggle={() => setFavorite(!favorite)} />} onSaveTags={async tags => { setTags(tags); return { ok: true }; }} onRetag={async () => ({ tags })} />;
}
