"use client";
import { TooltipHint } from "@/components/ui/tooltip";

import type { ReactNode, Ref } from "react";
import { ArrowUp, Link2, Square, Tags, X } from "lucide-react";
import { ComposerTags } from "@/components/composer-tags";
import { TagChip } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { tagColor } from "@/lib/tags";
import "./add-composer.css";

/** Workspace presentation only: callers own parsing, persistence and local demo state. */
export function AddComposer({ formRef, submitRef, links, onLinksChange, tags, onTagsChange, rootColors, existingTags, tagMode, onTagModeChange, running = false, submitDisabled, onSubmit, onClose, onStop, stopping=false, input, status, ripple, suggestions }: {
  formRef?: Ref<HTMLFormElement>;
  submitRef?: Ref<HTMLButtonElement>;
  links: string[];
  onLinksChange: (links: string[]) => void;
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  rootColors: Map<string, string>;
  existingTags: string[];
  tagMode: boolean;
  onTagModeChange: (open: boolean) => void;
  running?: boolean;
  submitDisabled: boolean;
  onSubmit: () => void;
  onClose?: () => void;
  onStop?: () => void;
  stopping?:boolean;
  input: ReactNode;
  status: ReactNode;
  ripple?: ReactNode;
  suggestions?: ReactNode;
}) {
  return <Collapsible open={tagMode} asChild>
    <form ref={formRef} aria-label="Add inspiration" data-tag-mode={tagMode}
      className="workspace-composer relative flex flex-col gap-1 border p-2 focus-within:border-foreground/30 motion-reduce:transition-none [&_button]:rounded-full [&_button]:[corner-shape:round]"
      onSubmit={event => { event.preventDefault(); onSubmit(); }}>
      {ripple}
      {/* Row 1: the links and what they are. */}
      <div className="flex flex-col px-2 pt-1">
        {links.length > 0 && <ul className="flex flex-wrap gap-1.5 pb-1 pt-1" aria-label="Links to add">
          {links.map(href => {
            const url = new URL(href), label = `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`;
            return <TooltipHint content={href} key={href}><li key={href}  className="inline-flex max-w-[min(15rem,100%)] items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs leading-5">
              <Link2 aria-hidden className="size-3 shrink-0 text-muted-foreground" />
              <span ref={el => void el?.toggleAttribute("data-clip", el.scrollWidth > el.clientWidth)} className="min-w-0 overflow-hidden whitespace-nowrap data-clip:[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)]">{label}</span>
              <button type="button" disabled={running} aria-label={`Remove link ${label}`} className="rounded-full p-0.5 text-muted-foreground hover:text-foreground" onClick={() => onLinksChange(links.filter(link => link !== href))}><X aria-hidden className="size-3" /></button>
            </li></TooltipHint>;
          })}
        </ul>}
        {input}
      </div>
      {suggestions}
      {/* Row 2: the tags being added (chips, or the tag field while tag mode is open). */}
      {tags.length > 0 && <div className="flex flex-wrap gap-1.5 px-2" aria-label="Tags for these links">
        {tags.map(name => <TagChip key={name} name={name} color={tagColor(name, rootColors)} disabled={running} onRemove={() => onTagsChange(tags.filter(tag => tag !== name))} />)}
      </div>}
      {/* Keep flex gaps mounted so only the reveal height changes on toggle. */}
      <div className="min-h-0"><CollapsibleContent className="composer-tags-reveal"><ComposerTags disabled={running} value={tags} onChange={onTagsChange} existing={existingTags} rootColors={rootColors} onExit={() => onTagModeChange(false)} /></CollapsibleContent></div>
      {/* Row 3: actions. Close on the left; AI status, tags and Add on the right. */}
      <div className="flex items-center gap-2">
        {onClose && <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label="Close" title="Close" tooltipDelay={1000} disabled={running} onClick={onClose}><X aria-hidden /></Button>}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {status}
          <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label="Add a tag" title="Add tags" tooltipDelay={1000} aria-pressed={tagMode}  disabled={running} onClick={() => onTagModeChange(!tagMode)}><Tags aria-hidden />{tags.length > 0 && <span className="sr-only">{tags.length} selected</span>}</Button>
          {running ? <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label={stopping?"Stopping Add":"Stop Add"} title="Stop adding" tooltipDelay={1000} disabled={stopping} onClick={event => { event.preventDefault(); onStop?.(); }}><Square aria-hidden className="size-3.5 fill-current" /></Button>
            : <Button ref={submitRef} type="submit" size="icon" className="workspace-add size-10 shrink-0 overflow-hidden rounded-full" aria-label="Add" disabled={submitDisabled} onPointerMove={event => {
              const box = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty("--pointer-x", `${event.clientX - box.left}px`);
              event.currentTarget.style.setProperty("--pointer-y", `${event.clientY - box.top}px`);
            }}><ArrowUp aria-hidden /></Button>}
        </div>
      </div>
    </form>
  </Collapsible>;
}
