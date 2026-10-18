"use client";

import { XIcon } from "lucide-react";
import { useId, useState } from "react";
import { canonicalTag, slugifyTagPath, tagColor } from "@/lib/tags";

type Props = {
  value: string[];
  onChange: (tags: string[]) => void;
  existing: string[];
  rootColors: Map<string, string>;
};

/** Nested tag entry: type `components/buttons`, press Enter or comma. The first tag sets the node colour (D-11). */
export function TagInput({ value, onChange, existing, rootColors }: Props) {
  const [draft, setDraft] = useState("");
  const [folded, setFolded] = useState(""); // says out loud when a word was folded onto an existing branch
  const listId = useId();
  const add = (raw: string) => {
    const typed = slugifyTagPath(raw);
    const tag = typed && canonicalTag(typed, [...existing, ...value]);
    if (tag && !value.includes(tag) && value.length < 10) onChange([...value, tag]);
    setFolded(tag && tag !== typed ? `“${typed}” is filed under ${tag}, so similar tags stay one branch.` : "");
    setDraft("");
  };

  return (
    <div className="space-y-2">
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-input px-2 py-1.5 focus-within:border-foreground/60">
        {value.map((tag, i) => (
          <span key={tag} className="inline-flex items-center gap-1.5 rounded-full bg-muted py-0.5 pr-1 pl-2 text-xs">
            {i === 0 ? (
              <span aria-hidden className="size-2 rounded-full" style={{ background: tagColor(tag, rootColors) }} />
            ) : (
              // The first tag sets the colour (D-11); this moves another one first (Phase 4, D-146).
              <button type="button" onClick={() => onChange([tag, ...value.filter((t) => t !== tag)])} aria-label={`Use ${tag} for the colour`} title="Use this tag's colour" className="grid size-4 place-items-center rounded-full hover:bg-foreground/10">
                <span aria-hidden className="size-2 rounded-full" style={{ background: tagColor(tag, rootColors) }} />
              </button>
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
      {folded && <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{folded}</p>}
    </div>
  );
}
