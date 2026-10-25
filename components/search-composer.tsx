"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowUp, Square, Maximize, Maximize2, Minimize2, Plus, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TooltipHint } from "@/components/ui/tooltip";

export function SearchComposer({ value, onChange, onSubmit, pending, onStop, stopping=false, onAdd, onFilters, filtersOpen, onFit, canFit, inputRef, dockRef, onHeight, children }: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  pending: boolean;
  onStop?:()=>void;
  stopping?:boolean;
  onAdd: () => void;
  onFilters?: () => void;
  filtersOpen: boolean;
  onFit: () => void;
  canFit: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  dockRef: RefObject<HTMLDivElement | null>;
  onHeight: (height: number) => void;
  children?: React.ReactNode;
}) {
  const [multiline, setMultiline] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const mirror = useRef<HTMLTextAreaElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const send = useRef<HTMLButtonElement>(null);
  const hasText = !!value.trim();
  const textClass = "field-sizing-content min-h-10 resize-none bg-transparent px-2 py-2.5 text-sm leading-5 outline-none placeholder:text-muted-foreground";

  useEffect(() => {
    const dock = dockRef.current, measure = mirror.current, controls = actions.current, opener = add.current;
    if (!dock || !measure || !controls || !opener) return;
    // Measure at compact width even after wrapping, so changing rows cannot cause a resize loop.
    const observer = new ResizeObserver(() => {
      if (!dock.offsetHeight) return;
      measure.style.width = `${Math.max(40, dock.clientWidth - 16 - opener.offsetWidth - controls.offsetWidth - 16)}px`;
      const wraps = value.includes("\n") || measure.scrollHeight > 44;
      setMultiline(wraps);
      if (!wraps) setExpanded(false);
      onHeight(dock.getBoundingClientRect().height);
    });
    observer.observe(dock);
    observer.observe(controls);
    observer.observe(opener);
    return () => observer.disconnect();
  }, [value, dockRef, onHeight]);

  function submit() {
    if (!hasText || pending) return;
    if (send.current && dockRef.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const button = send.current.getBoundingClientRect(), dock = dockRef.current.getBoundingClientRect();
      setRipple({ x: button.left + button.width / 2 - dock.left, y: button.top + button.height / 2 - dock.top, id: performance.now() });
    }
    onSubmit();
  }

  return <div ref={dockRef} role="toolbar" aria-label="Canvas tools" data-multiline={multiline} data-expanded={expanded && multiline}
    className="workspace-dock workspace-composer relative mx-auto w-full border p-2 focus-within:border-foreground/30 [&_button]:rounded-full [&_button]:[corner-shape:round]"
    style={multiline ? { borderRadius: "var(--workspace-composer-radius)" } : undefined}>
    {ripple && <span key={ripple.id} aria-hidden className="workspace-add-ripple" style={{ left: ripple.x, top: ripple.y }} onAnimationEnd={() => setRipple(null)} />}
    <form aria-label="Search inspirations" className={`relative flex items-end gap-2 ${multiline ? "flex-wrap" : ""}`} onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <Button ref={add} type="button" className="workspace-add-opener glow-ring h-10 shrink-0 gap-1.5 rounded-full px-3.5" aria-label="Add new"  aria-haspopup="dialog" onClick={onAdd}><Plus aria-hidden /><span className="relative -top-px">Add</span></Button>
      <label htmlFor="workspace-search" className="sr-only">Search inspirations</label>
      <textarea ref={inputRef} id="workspace-search" role="searchbox" aria-multiline="true" aria-describedby="workspace-search-hint" data-slot="composer"
        value={value} rows={1} spellCheck={false} enterKeyHint="send" placeholder="Search…"
        className={`${textClass} ${multiline ? "order-first w-full basis-full px-3 pr-10" : "min-w-0 flex-1"} ${expanded && multiline ? "min-h-[min(45dvh,24rem)] max-h-[55dvh]" : "max-h-40"}`}
        onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); }
          if (event.key === "Escape") { event.stopPropagation(); if (expanded) setExpanded(false); else { onChange(""); inputRef.current?.blur(); } }
        }} />
      {multiline && <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 size-8" aria-label={expanded ? "Collapse search input" : "Expand search input"} aria-controls="workspace-search" aria-expanded={expanded} onClick={() => { setExpanded((open) => !open); inputRef.current?.focus(); }}>
        {expanded ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
      </Button>}
      <div ref={actions} className="ml-auto flex shrink-0 items-center gap-2">
        {children}
        <Button type="button" variant="ghost" size="icon" className="size-10" aria-label="Filters"  disabled={!onFilters} aria-haspopup="dialog" aria-expanded={filtersOpen} onClick={onFilters}><SlidersHorizontal aria-hidden /></Button>
        <TooltipHint content="Fit all nodes, or the current search and filter matches" delayDuration={1000}><Button type="button" variant="ghost" size="icon" className="size-10" aria-label="Reset view" disabled={!canFit} onClick={onFit}><Maximize aria-hidden /></Button></TooltipHint>
        {pending ? <Button type="button" variant="ghost" size="icon" className="size-10" aria-label={stopping?"Stopping search":"Stop search"} disabled={stopping} onClick={event => { event.preventDefault(); onStop?.(); }}><Square aria-hidden className="size-3.5 fill-current" /></Button> : hasText && <Button ref={send} type="submit" size="icon" className="workspace-add size-10 overflow-hidden rounded-full" aria-label="Send search query"  disabled={pending} aria-busy={pending} onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty("--pointer-x", `${event.clientX - box.left}px`);
          event.currentTarget.style.setProperty("--pointer-y", `${event.clientY - box.top}px`);
        }}><ArrowUp aria-hidden /></Button>}
      </div>
      <textarea ref={mirror} aria-hidden disabled tabIndex={-1} value={value} readOnly className={`${textClass} pointer-events-none fixed -left-[9999px] top-0 invisible`} />
      <p id="workspace-search-hint" className="sr-only">Enter to search. Shift+Enter for a new line.</p>
    </form>
  </div>;
}
