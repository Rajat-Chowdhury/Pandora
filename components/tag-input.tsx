"use client";
import { TooltipHint } from "@/components/ui/tooltip";

import { ChevronDown, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Command as CommandPrimitive } from "cmdk";
import { Popover } from "radix-ui";
import { Command, CommandItem, CommandList } from "@/components/ui/command";
import { TagChip } from "@/components/tag-chip";
import { canonicalTag, slugifyTagPath, tagColor } from "@/lib/tags";
import "./tag-input.css";

type Props = {
  label?: string;
  value: string[];
  onChange: (tags: string[]) => void;
  existing: string[];
  rootColors: Map<string, string>;
};

/** Nested tag entry: type `components/buttons`, press Enter or comma. The first tag sets the node colour (D-11). */
export function TagInput({ label = "Tags", value, onChange, existing, rootColors }: Props) {
  const [draft, setDraft] = useState("");
  const [folded, setFolded] = useState(""); // says out loud when a word was folded onto an existing branch
  const [open, setOpen] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const query = slugifyTagPath(draft);
  const suggestions = existing.filter(tag => !value.includes(tag) && tag.includes(query));
  const next = query && canonicalTag(query, [...existing, ...value]);
  const add = (raw: string) => {
    const typed = slugifyTagPath(raw);
    const tag = typed && canonicalTag(typed, [...existing, ...value]);
    if (tag && !value.includes(tag) && value.length < 10) onChange([...value, tag]);
    setFolded(tag && tag !== typed ? `“${typed}” is filed under ${tag}, so similar tags stay one branch.` : "");
    setDraft("");
  };

  return (
    <div ref={area} data-tag-dropdown-open={open || undefined} className="tag-input space-y-2">
      <div className="min-h-10 space-y-2 rounded-md border border-input px-2 py-1.5">
        {value.length > 0 && <div data-selected-tags className="flex flex-wrap items-center gap-1.5">
        {value.map((tag, i) => (
          <span key={tag} className="inline-flex items-center gap-1.5 rounded-full bg-muted py-0.5 pr-1 pl-2 text-xs">
            {i === 0 ? (
              <span aria-hidden className="size-2 rounded-full" style={{ background: tagColor(tag, rootColors) }} />
            ) : (
              // The first tag sets the colour (D-11); this moves another one first (Phase 4, D-146).
              <TooltipHint content="Use this tag's colour"><button type="button" onClick={() => onChange([tag, ...value.filter((t) => t !== tag)])} aria-label={`Use ${tag} for the colour`}  className="grid size-4 place-items-center rounded-full hover:bg-foreground/10">
                <span aria-hidden className="size-2 rounded-full" style={{ background: tagColor(tag, rootColors) }} />
              </button></TooltipHint>
            )}
            {tag}
            {i === 0 && value.length > 1 && <span className="text-muted-foreground">(colour)</span>}
            <button
              type="button"
              onClick={() => onChange(value.filter((t) => t !== tag))}
              className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
              aria-label={`Remove tag ${tag}`}
            >
              <XIcon className="size-3" />
            </button>
          </span>
        ))}
        </div>}
        <Command label={label} shouldFilter={false} className="h-auto overflow-visible rounded-md! bg-transparent p-0" onKeyDown={event => {
          if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); }
        }}>
        <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Anchor asChild>
        <div className="relative">
        <CommandPrimitive.Input value={draft} onValueChange={text => { setDraft(text); setOpen(true); }}
          data-slot="tag-entry"
          aria-expanded={open}
          onClick={() => setOpen(wasOpen => !wasOpen)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !open && !draft) { e.preventDefault(); e.stopPropagation(); setOpen(true); }
            if (e.key === "ArrowDown") setOpen(true);
            if (e.key === "," && draft.trim()) {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => { if (draft.trim()) add(draft); }}
          placeholder="Select tags"
          className="block w-full min-w-0 rounded-md border-0 bg-muted py-1 pr-7 pl-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:bg-accent"
          autoComplete="off"
          spellCheck={false}
        />
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
        </Popover.Anchor>
        <Popover.Portal forceMount>
        <Popover.Content forceMount hidden={!open} align="start" sideOffset={4} className="z-50 w-[var(--radix-popover-trigger-width)] rounded-md border bg-popover p-1 shadow-lg" onOpenAutoFocus={event => event.preventDefault()} onCloseAutoFocus={event => event.preventDefault()} onInteractOutside={event => {
          if (event.target instanceof Node && area.current?.contains(event.target)) event.preventDefault();
        }}>
        <CommandList className="max-h-48 p-0 [mask-image:none]" onMouseDown={event => event.preventDefault()}>
          {suggestions.map(tag => <CommandItem key={tag} value={tag} disabled={value.length >= 10} onSelect={() => add(tag)}><TagChip name={tag} color={tagColor(tag, rootColors)} /></CommandItem>)}
          {next && !value.includes(next) && !suggestions.includes(next) && <CommandItem value={next} aria-label={`Add #${next}`} disabled={value.length >= 10} onSelect={() => add(draft)}>Add <TagChip name={next} color={tagColor(next, rootColors)} /></CommandItem>}
          {value.length >= 10 && <p role="status" className="px-2 py-1 text-xs text-muted-foreground">Up to 10 tags per link.</p>}
        </CommandList>
        </Popover.Content>
        </Popover.Portal>
        </Popover.Root>
        </Command>
      </div>
      {folded && <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{folded}</p>}
    </div>
  );
}
