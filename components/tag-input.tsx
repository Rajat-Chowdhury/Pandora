"use client";

import { XIcon } from "lucide-react";
import { useId, useState } from "react";
import { slugifyTagPath, tagColor } from "@/lib/tags";

type Props = {
  value: string[];
  onChange: (tags: string[]) => void;
  existing: string[];
  rootColors: Map<string, string>;
  suggestions?: string[];
};

/** Nested tag entry: type `components/buttons`, press Enter or comma. The first tag sets the node colour (D-11). */
export function TagInput({ value, onChange, existing, rootColors, suggestions = [] }: Props) {
  const [draft, setDraft] = useState("");
  const listId = useId();
  const add = (raw: string) => {
    const tag = slugifyTagPath(raw);
    if (tag && !value.includes(tag) && value.length < 10) onChange([...value, tag]);
    setDraft("");
  };
  const open = suggestions.filter((s) => !value.includes(s));

  return (
    <div className="space-y-2">
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-input px-2 py-1.5 focus-within:border-foreground/60">
        {value.map((tag, i) => (
          <span key={tag} className="inline-flex items-center gap-1.5 rounded-full bg-muted py-0.5 pr-1 pl-2 text-xs">
            <span aria-hidden className="size-2 rounded-full" style={{ background: tagColor(tag, rootColors) }} />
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
        <input
          id="tags"
          list={listId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === ",") && draft.trim()) {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => draft.trim() && add(draft)}
          placeholder={value.length ? "" : "components/buttons, motion…"}
          className="min-w-32 flex-1 bg-transparent py-0.5 text-sm outline-none placeholder:text-muted-foreground"
          autoComplete="off"
          spellCheck={false}
        />
        <datalist id={listId}>
          {existing.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </div>
      {open.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">Suggested</span>
          {open.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-full border border-dashed border-foreground/30 px-2 py-0.5 text-foreground/82 hover:border-foreground/60 hover:text-foreground"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
