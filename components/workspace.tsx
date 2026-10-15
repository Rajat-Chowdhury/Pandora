"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Maximize, Plus, Search, SlidersHorizontal } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { Button } from "@/components/ui/button";
import { AddDialog } from "@/components/add-dialog";
import { WorkspacePanels, type WorkspacePanel } from "@/components/workspace-panels";
import { ProfileMenu } from "@/components/profile-menu";
import type { GraphApi } from "@/components/graph-canvas";
import type { GraphItem } from "@/lib/graph";

const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });
const GraphCanvas = dynamic(() => import("@/components/graph-canvas"), { ssr: false }); // canvas + d3 need the browser

const constellation = `       ·          ·
   ·       ◇ ── ·
       ·  ╱ ╲
         ·   ·      ·
    ·           ·`;

type Library = { existingTags: string[]; rootColors: [string, string][]; itemCount: number; items?: GraphItem[]; sharedUrl?: string };

export function Workspace({ email, avatarUrl, signOutAction, library }: { email: string; avatarUrl?: string; signOutAction?: () => Promise<void>; library?: Library }) {
  const [panel, setPanel] = useState<WorkspacePanel>(library?.sharedUrl ? "add" : null);
  const [query, setQuery] = useState("");
  const [tagView, setTagView] = useState("your-tags");
  const [backgroundMotion, setBackgroundMotion] = useState(true);
  const [graph, setGraph] = useState<GraphApi | null>(null);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  function openPanel(next: WorkspacePanel) {
    returnFocus.current = document.activeElement as HTMLElement;
    setPanel(next);
  }
  return (
    <div data-populated={Boolean(library?.itemCount)} className="workspace relative isolate flex h-full min-h-96 flex-col overflow-hidden bg-background">
      <div aria-hidden="true" className="workspace-aura pointer-events-none absolute inset-0 -z-10"><WorkspaceMesh animated={backgroundMotion} /></div>
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 p-4 sm:p-6">
        <ToggleGroup.Root type="single" value={tagView} onValueChange={(value) => { if (value) setTagView(value); }} aria-label="Tag view" className="workspace-top-tabs inline-flex gap-1 rounded-full border p-1">
          <ToggleGroup.Item value="popular" className="rounded-full px-3 py-2 text-xs text-muted-foreground hover:text-foreground data-[state=on]:bg-foreground/10 data-[state=on]:text-foreground">Popular</ToggleGroup.Item>
          <ToggleGroup.Item value="your-tags" className="rounded-full px-3 py-2 text-xs text-muted-foreground hover:text-foreground data-[state=on]:bg-foreground/10 data-[state=on]:text-foreground">Your tags</ToggleGroup.Item>
        </ToggleGroup.Root>
        <ProfileMenu email={email} avatarUrl={avatarUrl} signOutAction={signOutAction} onPanel={(next) => { returnFocus.current = profileTrigger.current; setPanel(next); }} triggerRef={profileTrigger} />
      </header>
      {tagView === "your-tags" && library?.items?.length ? (
        <section aria-label="Graph canvas" className="relative flex-1">
          <GraphCanvas items={library.items} rootColors={library.rootColors} existingTags={library.existingTags} query={query} onApi={setGraph} />
        </section>
      ) : (
      <section aria-label="Graph canvas" className="flex flex-1 items-center justify-center px-6 pb-40 pt-28 sm:pb-28">
        <div className="max-w-xs text-center">
          <pre aria-hidden="true" className="mb-7 font-mono text-sm leading-6 text-muted-foreground">{constellation}</pre>
          <h1 className="text-2xl sm:text-3xl">{tagView === "popular" ? "Popular, picked for you." : "Room for inspiration."}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{tagView === "popular" ? "A curated collection of design resources is coming soon." : <>Your links, ideas and discoveries.<br />A little more connected.</>}</p>
          <p className="mt-5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Graph view · UI preview
          </p>
        </div>
      </section>
      )}
      <div className="absolute inset-x-0 bottom-0 z-10 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
        <div ref={dock} role="toolbar" aria-label="Canvas tools" className="workspace-dock mx-auto flex w-fit max-w-full items-center gap-1 rounded-2xl border bg-card p-2 sm:gap-2">
          <Button className="workspace-add h-10 gap-2 rounded-lg px-3" aria-label="Add new" aria-haspopup="dialog" aria-expanded={panel === "add"} onClick={() => openPanel(panel === "add" ? null : "add")}><Plus aria-hidden="true" /><span className="hidden sm:inline">Add new</span></Button>
          <Button variant="ghost" className="h-10 gap-2 px-3" aria-label="Search" aria-haspopup="dialog" aria-expanded={panel === "search"} onClick={() => openPanel(panel === "search" ? null : "search")}><Search aria-hidden="true" />Search{query && <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />}</Button>
          <Button variant="ghost" size="icon" className="size-10" aria-label="Filters" title="Filters" aria-haspopup="dialog" aria-expanded={panel === "filters"} onClick={() => openPanel(panel === "filters" ? null : "filters")}><SlidersHorizontal aria-hidden="true" /></Button>
          <div aria-hidden="true" className="mx-1 hidden h-6 w-px bg-border sm:block" />
          <Button disabled={!graph} onClick={() => graph?.fit()} variant="ghost" size="icon" className="size-10" aria-label="Reset view" title="Fit all nodes, or the current search and filter matches"><Maximize aria-hidden="true" /></Button>
        </div>
      </div>
      <AddDialog
        anchorRef={dock}
        open={panel === "add"}
        onOpenChange={(open) => (open ? openPanel("add") : setPanel(null))}
        onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus.current?.focus(); }}
        existingTags={library?.existingTags}
        rootColors={library?.rootColors}
        initialUrl={library?.sharedUrl}
      />
      <WorkspacePanels panel={panel} onClose={() => setPanel(null)} email={email} onReturnFocus={() => returnFocus.current?.focus()} anchorRef={dock} query={query} onQueryChange={setQuery} backgroundMotion={backgroundMotion} onBackgroundMotionChange={setBackgroundMotion} />
    </div>
  );
}
