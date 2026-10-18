"use client";

import { Command as CommandPrimitive } from "cmdk";
import { X } from "lucide-react";
import { useState } from "react";
import { Command, CommandItem, CommandList } from "@/components/ui/command";
import { canonicalTag, slugifyTagPath, tagColor } from "@/lib/tags";

export function ComposerTags({ value, onChange, existing, rootColors, onExit, disabled = false }: {
  value: string[];
  onChange: (tags: string[]) => void;
  existing: string[];
  rootColors: Map<string, string>;
  onExit: () => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const query = slugifyTagPath(draft.replace(/^#/, ""));
  const suggestions = existing.filter((tag) => !value.includes(tag) && tag.includes(query)).slice(0, 6);
  const tag = query && canonicalTag(query, [...existing, ...value]);
  const add = (next: string) => {
    if (next && !value.includes(next) && value.length < 10) onChange([...value, next]);
    setDraft("");
  };
  return <Command shouldFilter={false} label="Add tags" className="relative h-auto overflow-visible bg-transparent p-0" onKeyDown={(event) => {
    if (event.key === "Escape") { event.stopPropagation(); if (draft) setDraft(""); else onExit(); }
  }}>
    <div className="mx-2 mt-2 flex min-h-10 flex-wrap items-center gap-2 border-t border-border/50 px-1 pb-2 pt-3">
      {value.map((name) => <span key={name} className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[11px]">
        <span aria-hidden className="size-1.5 rounded-full" style={{ background: tagColor(name, rootColors) }} />{name}
        <button disabled={disabled} type="button" aria-label={`Remove tag ${name}`} className="rounded-full p-0.5 text-muted-foreground hover:text-foreground" onClick={() => onChange(value.filter((item) => item !== name))}><X aria-hidden className="size-3" /></button>
      </span>)}
      <CommandPrimitive.Input data-slot="composer" disabled={disabled} autoFocus aria-label="Add tags" value={draft} onValueChange={setDraft} placeholder="#tag or #tag/nested" className="min-w-28 flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground" spellCheck={false} autoComplete="off" />
    </div>
    <CommandList hidden={!draft.trim()} className="absolute inset-x-0 bottom-full z-50 mb-2 max-h-48 rounded-xl border bg-popover p-1 shadow-md">
      {suggestions.map((name) => <CommandItem key={name} value={name} disabled={disabled || value.length >= 10} onSelect={() => add(name)}>{name}</CommandItem>)}
      {tag && !value.includes(tag) && !suggestions.includes(tag) && <CommandItem value={tag} disabled={value.length >= 10} onSelect={() => add(tag)}>Add #{tag}</CommandItem>}
      {value.length >= 10 && <p role="status" className="px-2 py-1 text-xs text-muted-foreground">Up to 10 tags per link.</p>}
    </CommandList>
  </Command>;
}
