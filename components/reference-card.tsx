"use client";
import { refreshWorkspace } from "@/lib/tab-sync";

import { useEffect, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { ExternalLink, MoreVertical, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {useResourceActions} from "@/components/offline-sync";
import { retagWithAi } from "@/app/app/ai-actions";
import { FavoriteButton, FavoriteToggle } from "@/components/favorite-button";
import { TagInput } from "@/components/tag-input";
import { LinkThumb } from "@/components/link-thumb";
import { TagChip } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import { Breathe } from "@/components/ui/breathe";
import { PopupBody } from "@/components/ui/popup-body";
import "./reference-card.css";
import type { GraphItem } from "@/lib/graph";
import { announceAiResult } from "@/lib/ai-notice";
import { tagColor } from "@/lib/tags";

/** One resource-card presentation for live graph popups and local landing scenes. */
export function ReferenceCard({ item, roots, headerActions, favoriteAction, tagContent, onReady, floating = false, editable = false, existingTags = [], onSaved, onDelete, onEdit, onSaveTags, onRetag, onCollect, ...props }: Omit<ComponentProps<"div">, "children"> & {
  item: GraphItem;
  onCollect?: (favorite?: boolean) => Promise<boolean>;
  roots: Map<string, string>;
  headerActions?: ReactNode;
  favoriteAction?: ReactNode;
  tagContent?: ReactNode;
  onReady?: (image: HTMLImageElement | HTMLVideoElement) => void;
  floating?: boolean;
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
  const [collectedFavorite, setCollectedFavorite] = useState(item.favorite ?? false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.tags);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const [retagging,setRetagging]=useState(false);
  const editor = useRef<HTMLFieldSetElement>(null);
  const edit = () => { if (onEdit) onEdit(); else { setDraft(item.tags); setError(""); setEditing(true); } };
  const persistTags = onSaveTags ?? ((tags: string[]) => setItemTags(item.id, tags));
  useEffect(() => {
    if (!editing) return;
    const frame = requestAnimationFrame(() => editor.current?.querySelector("input")?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [editing]);
  const restore = async () => {
    const result = await persistTags(item.tags).catch(() => ({ error: "Couldn't restore tags. Try again." }));
    if ("error" in result) return void toast.error(result.error);
    toast("Tags restored"); if (!onSaveTags) refreshWorkspace(router);
  };
  const save = () => start(async () => {
    try {
      const result = await persistTags(draft);
      if ("error" in result) { setError(result.error); return; }
      setEditing(false); onSaved?.(); if (!onSaveTags) refreshWorkspace(router);
      toast.success("queued" in result ? "Tag edit queued for sync" : draft.length ? "Tags updated" : "Tags removed", { duration: 10_000, action: { label: "Undo", onClick: restore } });
    } catch { setError("Couldn't save tags. Try again."); }
  });
  const retag = () => {
    setRetagging(true);
    start(async () => {
    try {
      const result = await (onRetag ? onRetag() : retagWithAi(item.id));
      if (!onRetag) announceAiResult(result);
      if ("error" in result) return void toast.error(result.error);
      setDraft(result.tags); setEditing(false); onSaved?.(); if (!onRetag) refreshWorkspace(router);
      toast.success(`Tagged with AI: ${result.tags.join(", ")}`, { duration: 10_000, action: item.tags.length ? { label: "Undo", onClick: restore } : undefined });
    } catch { toast.error("Couldn't retag this link. Try again."); }
    finally {setRetagging(false);}
    });
  };
  const collect = (favorite?: boolean) => start(async () => {
    try { if (await onCollect?.(favorite) && favorite !== undefined) setCollectedFavorite(favorite); }
    catch { toast.error("Couldn't save this reference. Try again."); }
  });
  const favorite = favoriteAction ?? (onCollect ? <FavoriteToggle title={item.title} on={collectedFavorite} disabled={saving} onToggle={() => collect(!collectedFavorite)} /> : editable ? <FavoriteButton itemId={item.id} title={item.title} favorite={item.favorite} /> : null);
  const picture = <div data-card-image className="relative"><LinkThumb key={item.id} path={item.thumb} src={item.preview} host={item.host} seed={item.id} onReady={onReady} />{favorite && <div className="absolute top-2 right-2">{favorite}</div>}</div>;
  const menu = editable && !onCollect ? <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild><Button variant="ghost" size="icon" className="shrink-0" aria-label={`Options for ${item.title}`}><MoreVertical aria-hidden className="size-4" /></Button></DropdownMenu.Trigger>
        <DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={4} onEscapeKeyDown={event => event.stopPropagation()} className="workspace-menu z-50 min-w-40 rounded-xl border bg-popover p-1 shadow-lg">
          {editable && <DropdownMenu.Item disabled={saving} onSelect={edit} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-highlighted:bg-muted"><Pencil aria-hidden className="size-4" />Edit</DropdownMenu.Item>}
          {editable && <DropdownMenu.Item disabled={saving} onSelect={retag} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-highlighted:bg-muted"><Sparkles aria-hidden className="size-4" />Retag with AI</DropdownMenu.Item>}
          {onDelete && <DropdownMenu.Item disabled={saving} onSelect={onDelete} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive outline-none data-highlighted:bg-muted"><Trash2 aria-hidden className="size-4" />Delete</DropdownMenu.Item>}
        </DropdownMenu.Content></DropdownMenu.Portal>
      </DropdownMenu.Root> : null;
  const heading = <div data-card-heading className="flex items-start gap-2 px-1">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="line-clamp-2 text-sm leading-snug">{item.title}</p>
        <p className="text-xs text-muted-foreground">{item.host}</p>
      </div>
      {headerActions}
      {!editing && menu && <div className="-mt-1 -mr-1 shrink-0">{menu}</div>}
    </div>;
  const tags = editable ? editing ? <fieldset ref={editor} disabled={saving} data-card-editing className="min-w-0 space-y-3 px-1">
    <p className="text-xs text-muted-foreground">Edit tags</p>
    <TagInput label="Edit tags" value={draft} onChange={setDraft} existing={existingTags} rootColors={roots} />
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    <div><Button variant="outline" size="sm" className="w-full" onClick={retag}>{retagging ? <Breathe size={16}/> : <Sparkles aria-hidden className="size-3.5" />}{retagging ? "Retagging…" : "Retag with AI"}</Button></div><div className="grid grid-cols-2 gap-2"><Button variant="outline" size="sm" onClick={() => { setDraft(item.tags); setEditing(false); setError(""); }}>Cancel</Button><Button size="sm" disabled={draft.join() === item.tags.join()} onClick={save}>{saving && !retagging ? "Saving…" : "Save tags"}</Button></div>
  </fieldset> : item.tags.length ? <ReferenceTags tags={item.tags} roots={roots} onEdit={edit} /> : <div className="flex items-center gap-2"><Button variant="ghost" size="sm" onClick={edit}>Add tags</Button><Button variant="ghost" size="sm" disabled={saving} onClick={retag}>{retagging ? <Breathe size={16}/> : <Sparkles aria-hidden className="size-3.5" />}{retagging ? "Retagging…" : "Tag with AI"}</Button></div> : <ReferenceTags tags={item.tags} roots={roots} />;
  const content = <>{picture}{heading}{retagging && !editing && <p role="status" className="flex items-center gap-2 px-1 text-xs"><Breathe size={16}/>Retagging…</p>}{editable && (item.health === "dead" || item.health === "suspect") && <p className="px-1 text-xs text-destructive">{item.health === "dead" ? "This link looks dead: it wasn't found on two checks a day apart." : "This link didn't answer the last check. It's re-checked tomorrow."}</p>}{tags}{!editing && tagContent && <div className={item.tags.length ? "pt-2" : undefined}>{tagContent}</div>}</>;
  return <div {...props} aria-label={item.title} className={`reference-card ${floating ? "pointer-events-auto absolute top-0 left-0 z-20 max-h-[calc(100%-1.5rem)] overflow-hidden overscroll-contain" : "relative"} flex w-72 max-w-[calc(100%-1.5rem)] flex-col gap-2 rounded-xl border bg-popover p-3 shadow-lg *:shrink-0 ${props.className ?? ""}`}>
    {floating ? <PopupBody className="reference-card-body space-y-2 p-0" style={{ flex: "0 1 auto", maskImage: "none" }}>{content}</PopupBody> : content}
    {!editing && <div data-card-actions className={`flex shrink-0 items-center gap-2 ${editable && item.tags.length && !tagContent ? "mt-2" : ""}`}>
      <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-foreground text-sm text-background shadow-inset">Open <ExternalLink aria-hidden className="size-3.5" /></a>
    </div>}
  </div>;
}

export function ReferenceTags({ tags, roots, onEdit }: { tags: string[]; roots: Map<string, string>; onEdit?: () => void }) {
  if (!tags.length) return null;
  return <ul aria-label="Tags" className="flex flex-wrap gap-1 px-1">{tags.map(name => <li key={name} className="flex items-center">{onEdit ? <button type="button" className="inline-flex min-h-6 items-center rounded-full" aria-label={`Edit tag ${name}`} onClick={onEdit}><TagChip name={name} color={tagColor(name, roots)} /></button> : <TagChip name={name} color={tagColor(name, roots)} />}</li>)}</ul>;
}

export function AddToMine({ onAdd }: { onAdd: () => Promise<void> }) {
  const [adding, startAdding] = useTransition();
  return <Button variant="outline" size="sm" className="w-full gap-1.5" disabled={adding} onClick={() => startAdding(onAdd)}><Plus aria-hidden className="size-3.5" />{adding ? "Adding…" : "Add to mine"}</Button>;
}

/** The same saved-card controls, with all demonstration edits kept in this component. */
export function DemoReferenceCard({ item, ...props }: ComponentProps<typeof ReferenceCard>) {
  const [tags, setTags] = useState(item.tags);
  const [favorite, setFavorite] = useState(false);
  return <ReferenceCard {...props} item={{ ...item, tags }} editable favoriteAction={<FavoriteToggle title={item.title} on={favorite} onToggle={() => setFavorite(!favorite)} />} onSaveTags={async tags => { setTags(tags); return { ok: true }; }} onRetag={async () => ({ tags })} />;
}
