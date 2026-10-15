"use client";

import { useRef, useState } from "react";
import { Diamond, Maximize, Plus, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AddDialog } from "@/components/add-dialog";
import { WorkspacePanels, type WorkspacePanel } from "@/components/workspace-panels";
import { ProfileMenu } from "@/components/profile-menu";

const constellation = `       ·          ·
   ·       ◇ ── ·
       ·  ╱ ╲
         ·   ·      ·
    ·           ·`;

// shortcut: canvas, search and zoom await the Phase 3 graph; never show sample nodes as saved data.
type Library = { existingTags: string[]; rootColors: [string, string][]; itemCount: number; sharedUrl?: string };

export function Workspace({ email, signOutAction, library }: { email: string; signOutAction?: () => Promise<void>; library?: Library }) {
  const [panel, setPanel] = useState<WorkspacePanel>(library?.sharedUrl ? "add" : null);
  const [query, setQuery] = useState("");
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  function openPanel(next: WorkspacePanel) {
    returnFocus.current = document.activeElement as HTMLElement;
    setPanel(next);
  }
  return (
    <div data-populated={Boolean(library?.itemCount)} className="workspace relative isolate flex h-full min-h-96 flex-col overflow-hidden bg-background">
      <div aria-hidden="true" className="workspace-aura pointer-events-none absolute inset-0 -z-10" />
      <header className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4 sm:p-6">
        <div className="flex items-center gap-3 pt-2">
          <span className="workspace-mark flex size-10 items-center justify-center rounded-xl"><Diamond aria-hidden="true" className="size-5" /></span>
          <div>
            <p className="text-sm font-semibold tracking-tight" translate="no">DesignKit</p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Your inspirations</p>
          </div>
        </div>
        <ProfileMenu email={email} signOutAction={signOutAction} onPanel={(next) => { returnFocus.current = profileTrigger.current; setPanel(next); }} triggerRef={profileTrigger} />
      </header>
      <section aria-label="Graph canvas" className="flex flex-1 items-center justify-center px-6 pb-40 pt-28 sm:pb-28">
        <div className="max-w-xs text-center">
          <pre aria-hidden="true" className="mb-7 font-mono text-sm leading-6 text-muted-foreground">{constellation}</pre>
          <h1 className="text-2xl sm:text-3xl">Room for inspiration.</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Your links, ideas and discoveries.<br />A little more connected.</p>
          <p className="mt-5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {library?.itemCount ? `${library.itemCount} saved · graph view arrives next` : "Graph view · UI preview"}
          </p>
        </div>
      </section>
      <div className="absolute inset-x-0 bottom-0 z-10 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
        <div role="toolbar" aria-label="Canvas tools" className="workspace-dock mx-auto grid w-full max-w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-1 rounded-2xl border bg-card p-2 sm:flex sm:w-fit sm:gap-2">
          <Button className="workspace-add h-10 gap-2 rounded-lg px-3" aria-label="Add new" onClick={() => openPanel("add")}><Plus aria-hidden="true" /><span className="hidden sm:inline">Add new</span></Button>
          <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
            <Input aria-label="Search inspirations" name="search" type="search" autoComplete="off" placeholder="Search inspirations…" className="h-10 min-w-24 border-transparent bg-background/50 pl-9 text-sm" value={query} onChange={(event) => setQuery(event.target.value)} aria-describedby={query ? "workspace-search-status" : undefined} />
          </div>
          <Button variant="ghost" size="icon" className="size-10" aria-label="Filters" title="Filters" onClick={() => openPanel("filters")}><SlidersHorizontal aria-hidden="true" /></Button>
          <div aria-hidden="true" className="mx-1 hidden h-6 w-px bg-border sm:block" />
          <Button disabled variant="ghost" size="icon" className="size-10" aria-label="Reset view" title="Fit all nodes, or the current search and filter matches"><Maximize aria-hidden="true" /></Button>
        </div>
        <p id="workspace-search-status" role="status" className="mt-2 text-center text-xs text-muted-foreground">{query ? "Search will be available when your graph is connected." : ""}</p>
      </div>
      <AddDialog
        open={panel === "add"}
        onOpenChange={(open) => (open ? openPanel("add") : setPanel(null))}
        onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus.current?.focus(); }}
        existingTags={library?.existingTags}
        rootColors={library?.rootColors}
        initialUrl={library?.sharedUrl}
      />
      <WorkspacePanels panel={panel} onClose={() => setPanel(null)} email={email} onReturnFocus={() => returnFocus.current?.focus()} />
    </div>
  );
}
