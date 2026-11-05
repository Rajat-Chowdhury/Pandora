"use client";

import { Command as CommandPrimitive } from "cmdk";
import { useLayoutEffect, useRef, useState } from "react";
import { Command, CommandItem, CommandList } from "@/components/ui/command";
import { canonicalTag, slugifyTagPath, tagColor } from "@/lib/tags";
import { TagChip } from "@/components/tag-chip";

export function ComposerTags({ value, onChange, existing, rootColors, onExit, disabled = false }: {
  value: string[];
  onChange: (tags: string[]) => void;
  existing: string[];
  rootColors: Map<string, string>;
  onExit: () => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  const query = slugifyTagPath(draft.replace(/^#/, ""));
  const suggestions = existing.filter((tag) => !value.includes(tag) && tag.includes(query));
  const tag = query && canonicalTag(query, [...existing, ...value]);
  const add = (next: string) => {
    if (next && !value.includes(next) && value.length < 10) onChange([...value, next]);
    setDraft("");
  };
  // Not positioned: the suggestion list anchors to the composer form and opens above it, clear of links and chips.
  return <Command shouldFilter={false} label="Add tags" className="h-auto overflow-visible bg-transparent p-0" onKeyDown={(event) => {
    if (event.key === "Escape") { event.stopPropagation(); if (draft) setDraft(""); else onExit(); }
  }}>
    <div className="mx-2 mt-2 flex min-h-10 flex-wrap items-center gap-2 px-1 pb-2 pt-3">
      <CommandPrimitive.Input ref={input} data-slot="composer" disabled={disabled} aria-label="Add tags" value={draft} onValueChange={setDraft} placeholder="Start typing #tag or #tag/nested to add tags" className="min-w-28 flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground" spellCheck={false} autoComplete="off" />
    </div>
    <CommandList hidden={!draft.trim()} className="absolute inset-x-2 bottom-full z-50 mb-2 max-h-48 rounded-xl border bg-popover p-1 shadow-md [mask-image:none]">
      {suggestions.map((name) => <CommandItem key={name} value={name} disabled={disabled || value.length >= 10} onSelect={() => add(name)}><TagChip name={name} color={tagColor(name, rootColors)} /></CommandItem>)}
      {tag && !value.includes(tag) && !suggestions.includes(tag) && <CommandItem value={tag} aria-label={`Add #${tag}`} disabled={value.length >= 10} onSelect={() => add(tag)}>Add <TagChip name={tag} color={tagColor(tag, rootColors)} /></CommandItem>}
      {value.length >= 10 && <p role="status" className="px-2 py-1 text-xs text-muted-foreground">Up to 10 tags per link.</p>}
    </CommandList>
  </Command>;
}
