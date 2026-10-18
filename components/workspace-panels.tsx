"use client";

import { ArrowUp, Check, Moon, SlidersHorizontal, UserRound, X } from "lucide-react";
import { useRef, useState, type RefObject } from "react";
import { AiStatusIcon } from "@/components/ai-status-icon";
import { AiSettings } from "@/components/ai-settings";
import { Button } from "@/components/ui/button";
import { FeedbackForm } from "@/components/feedback-form";
import { ExportOptions } from "@/components/export-options";
import { DockPanel } from "@/components/dock-panel";
import { GraphFilters, type GraphFiltersProps } from "@/components/graph-filters";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

export type WorkspacePanel = "add" | "search" | "filters" | "profile" | "settings" | "export" | "feedback" | null;
// "add" is the real capture dialog (components/add-dialog.tsx); these are the simple panels.
const titles = { filters: "Filters", profile: "Profile", settings: "Settings", feedback: "Feedback", export: "Export graph" };
const descriptions = {
  filters: "Make a little space for what you’re looking for.",
  profile: "The person behind this collection.",
  settings: "A quiet workspace, by design.",
  feedback: "Help shape Pandora. Tell us what you think.",
  export: "Take your inspirations with you.",
};

export function WorkspacePanels({ panel, onClose, email, onReturnFocus, anchorRef, query, onQueryChange, results = null, suggestion = null, backgroundMotion, onBackgroundMotionChange, onAskAi, asking, reading, onSettings, ...filters }: {
  panel: WorkspacePanel;
  onClose: () => void;
  email: string;
  onReturnFocus: () => void;
  anchorRef: RefObject<HTMLDivElement | null>;
  query: string;
  onQueryChange: (query: string) => void;
  /** Links matching the query; null when there is no query. */
  results?: number | null;
  suggestion?: string | null;
  backgroundMotion: boolean;
  onBackgroundMotionChange: (enabled: boolean) => void;
  /** Smart search (D-107): present only while an AI is connected and answering. */
  onAskAi?: () => void;
  onSettings?: () => void;
  asking?: boolean;
  /** What the AI looked for, after it answered. */
  reading?: string | null;
} & GraphFiltersProps) {
  const [searchFilters, setSearchFilters] = useState(false);
  const searchAnchor = useRef<HTMLDivElement>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  if (panel === "search") {
    const close = () => { setSearchFilters(false); onClose(); requestAnimationFrame(onReturnFocus); };
    return <div ref={searchAnchor} className="workspace-composer-view w-full space-y-2" onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); if (searchFilters) setSearchFilters(false); else close(); } }}>
      <p role="status" aria-live="polite" className={query.trim() ? "px-4 text-center text-xs text-muted-foreground" : "sr-only"}>
        {asking ? "Your AI is reading it…" : reading || (results === null ? "Find a link, a thought, a connection." : results > 0 ? results + (results === 1 ? " link matches." : " links match.") : "No links match “" + query.trim() + "”.")}
      </p>
      {results === 0 && suggestion && <Button variant="outline" size="sm" className="mx-auto flex" onClick={() => onQueryChange(suggestion)}>Did you mean “{suggestion}”?</Button>}
      <form aria-label="Search inspirations" className="workspace-composer flex items-center gap-1 border bg-card/90 p-2 backdrop-blur-xl focus-within:border-foreground/30" onSubmit={(event) => { event.preventDefault(); onAskAi?.(); }}>
        <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label="Close" title="Close (Esc)" onClick={close}><X aria-hidden /></Button>
        <Input autoFocus aria-label="Search inspirations" name="search" type="search" autoComplete="off" placeholder="Search your inspirations…" value={query} onChange={(event) => onQueryChange(event.target.value)} className="h-10 min-w-0 flex-1 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0" />
        <Button ref={filterTrigger} type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label="Filters" aria-haspopup="dialog" aria-expanded={searchFilters} onClick={() => setSearchFilters((open) => !open)}><SlidersHorizontal aria-hidden /></Button>
        <AiStatusIcon available={!!onAskAi} onSettings={onSettings} message={onAskAi ? "Your AI is ready. Press Enter to search with AI." : "AI is unavailable. Search still matches your links and tags."} />
        <Button type="submit" size="icon" className="size-10 shrink-0" disabled={asking || !query.trim()} aria-label={onAskAi ? "Ask your AI" : "Search inspirations"}><ArrowUp aria-hidden /></Button>
      </form>
      {searchFilters && <DockPanel open onOpenChange={setSearchFilters} anchorRef={searchAnchor} title={titles.filters} description={descriptions.filters} className="w-80 max-w-[calc(100vw-2rem)]" onCloseAutoFocus={(event) => { event.preventDefault(); filterTrigger.current?.focus(); }}><GraphFilters {...filters} /></DockPanel>}
    </div>;
  }
  if (panel === "filters") return (
    <DockPanel open onOpenChange={(open) => { if (!open) onClose(); }} anchorRef={anchorRef} title={titles.filters} description={descriptions.filters}
      onCloseAutoFocus={(event) => { event.preventDefault(); onReturnFocus(); }}>
      <GraphFilters {...filters} />
    </DockPanel>
  );
  return (
    <Dialog open={panel !== null && panel !== "add"} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="workspace-dialog max-h-[85dvh] overflow-y-auto overscroll-contain p-6 motion-reduce:animate-none motion-reduce:transition-none sm:max-w-md" onOpenAutoFocus={(event) => {
        event.preventDefault();
        if (event.target instanceof HTMLElement) event.target.focus();
      }} onCloseAutoFocus={(event) => {
        event.preventDefault(); onReturnFocus();
      }}>
        <DialogHeader><DialogTitle className="text-2xl">{panel && panel !== "add" ? titles[panel] : "Workspace"}</DialogTitle><DialogDescription>{panel && panel !== "add" ? descriptions[panel] : ""}</DialogDescription></DialogHeader>
        {panel === "feedback" && <FeedbackForm />}
        {panel === "export" && <ExportOptions />}
        {panel === "profile" && <div className="space-y-5 pt-2">
          <div className="flex items-center gap-4"><div className="flex size-12 shrink-0 items-center justify-center rounded-full border bg-muted"><UserRound aria-hidden="true" className="size-5" /></div><div className="min-w-0"><p className="text-sm">Your account</p><p className="mt-1 break-words text-sm text-muted-foreground">{email}</p></div></div>
          <div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><Check aria-hidden="true" className="size-4" />Private, invite-only workspace</div>
        </div>}
        {panel === "settings" && <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between rounded-lg border p-4"><span className="flex items-center gap-3 text-sm"><Moon aria-hidden="true" className="size-4 text-muted-foreground" />Appearance</span><span className="text-sm text-muted-foreground">Dark</span></div>
          <label className="flex min-h-12 items-center justify-between gap-4 rounded-lg border p-4 text-sm"><span>Background motion</span><Switch checked={backgroundMotion} onCheckedChange={onBackgroundMotionChange} aria-label="Background motion" /></label>
          <AiSettings />
          <p className="text-xs leading-5 text-muted-foreground">Motion follows your device’s reduced-motion preference. More settings will appear as the workspace grows.</p>
        </div>}
      </DialogContent>
    </Dialog>
  );
}
