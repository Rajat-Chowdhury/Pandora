"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveItem } from "@/app/app/actions";
import { addWithAi, tagPending } from "@/app/app/ai-actions";
import { Maximize, Plus, Search, SlidersHorizontal } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { Button } from "@/components/ui/button";
import { AddDialog } from "@/components/add-dialog";
import { WorkspacePanels, type WorkspacePanel } from "@/components/workspace-panels";
import { ProfileMenu } from "@/components/profile-menu";
import type { GraphApi } from "@/components/graph-canvas";
import { didYouMean, searchItems, type GraphItem } from "@/lib/graph";
import { takeQueued, queueAdd } from "@/lib/pending-adds";
import { toPopular, type PopularSeed } from "@/lib/popular";

const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });
const GraphCanvas = dynamic(() => import("@/components/graph-canvas"), { ssr: false }); // canvas + d3 need the browser

const constellation = `       ·          ·
   ·       ◇ ── ·
       ·  ╱ ╲
         ·   ·      ·
    ·           ·`;

type Library = { existingTags: string[]; rootColors: [string, string][]; itemCount: number; items?: GraphItem[]; links?: { source: string; target: string }[]; sharedUrl?: string };

export function Workspace({ email, avatarUrl, signOutAction, library }: { email: string; avatarUrl?: string; signOutAction?: () => Promise<void>; library?: Library }) {
  const [panel, setPanel] = useState<WorkspacePanel>(library?.sharedUrl ? "add" : null);
  const [query, setQuery] = useState("");
  // Search runs once typing has paused for 1 s (D-101), not on every keystroke; clearing applies at once.
  const [deferredQuery, setDeferredQuery] = useState(query);
  useEffect(() => {
    const wait = setTimeout(() => setDeferredQuery(query), query.trim() ? 1000 : 0);
    return () => clearTimeout(wait);
  }, [query]);
  const [tagView, setTagView] = useState("your-tags");
  const [backgroundMotion, setBackgroundMotion] = useState(true);
  const [graph, setGraph] = useState<GraphApi | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null); // a link to fly to once it's on the graph
  const [popular, setPopular] = useState<(ReturnType<typeof toPopular> & { seed: PopularSeed[] }) | null>(null);
  const router = useRouter();
  useEffect(() => {
    // Loaded on first visit to Popular, so it stays out of the /app bundle.
    if (tagView === "popular" && !popular) import("@/supabase/seed/collectui.json").then(({ default: seed }) => setPopular({ ...toPopular(seed), seed }));
  }, [tagView, popular]);
  // The Search panel's result count and "did you mean" use the same search the graph dims by.
  const searched = tagView === "popular" ? popular?.items : library?.items;
  const found = useMemo(() => searchItems(searched ?? [], deferredQuery), [searched, deferredQuery]);
  const suggestion = useMemo(() => (found?.size === 0 ? didYouMean(searched ?? [], deferredQuery) : null), [found, searched, deferredQuery]);
  const showMine = (id: string) => {
    setTagView("your-tags");
    setFocusId(id);
  };
  // After a bulk add, the cards page through what was added: "3 / 20" with previous and next (D-104).
  const [review, setReview] = useState<{ ids: string[]; index: number } | null>(null);
  const reviewAdded = (ids: string[]) => {
    if (!ids.length) return;
    setReview({ ids, index: 0 });
    showMine(ids[0]);
  };
  const reviewTo = (index: number) => {
    if (!review) return;
    setReview({ ...review, index });
    setFocusId(review.ids[index]);
  };
  const reviewDeleted = (id: string) => {
    if (!review?.ids.includes(id)) return;
    const ids = review.ids.filter((x) => x !== id);
    const index = Math.min(review.index, ids.length - 1);
    setReview(ids.length ? { ids, index } : null);
    if (ids.length) setFocusId(ids[index]);
  };

  // Back online, or on open: save links queued offline, then let the AI tag what it missed while down (D-103).
  useEffect(() => {
    const sync = async () => {
      if (!navigator.onLine) return;
      let saved = 0;
      let tagged = 0;
      const queued = takeQueued();
      try {
        for (const [i, url] of queued.entries()) {
          try {
            const res = await addWithAi([url], { orphanIfAiDown: true });
            if ("added" in res) saved += res.added.length;
            else if ("aiError" in res && "id" in (await saveItem({ url, tags: [] }))) saved++; // no AI connected: an orphan you tag yourself
          } catch {
            queued.slice(i).forEach(queueAdd); // still offline after all: keep the rest for next time
            break;
          }
        }
        for (let round = 0; round < 10; round++) {
          const res = await tagPending();
          tagged += res.tagged;
          if (!res.tagged || !res.remaining) break;
        }
      } catch {
        return; // the server is unreachable; try again on the next "online"
      }
      if (saved) toast.success(`${saved} link${saved === 1 ? "" : "s"} you added offline ${saved === 1 ? "is" : "are"} saved`);
      if (tagged) toast(`Your AI tagged ${tagged} link${tagged === 1 ? "" : "s"} that were waiting`);
      if (saved || tagged) router.refresh();
    };
    void sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [router]);
  const addFromPopular = async (item: GraphItem) => {
    const seed = popular?.seed.find((s) => s.url === item.url);
    if (!seed) return;
    const res = await saveItem({ ...seed, note: item.note ?? undefined });
    if (!("id" in res) && !res.duplicateId) return void toast.error(res.error);
    const id = "id" in res ? res.id : res.duplicateId!;
    toast.success("id" in res ? `Added “${item.title}” to your library` : "Already in your library", { action: { label: "Show", onClick: () => showMine(id) } });
    router.refresh();
  };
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
      {tagView === "popular" && popular ? (
        <section aria-label="Popular graph" className="relative flex-1">
          <GraphCanvas key="popular" items={popular.items} rootColors={popular.rootColors} query={deferredQuery} onApi={setGraph} onAdd={addFromPopular} />
        </section>
      ) : tagView === "your-tags" && library?.items?.length ? (
        <section aria-label="Graph canvas" className="relative flex-1">
          <GraphCanvas key="mine" items={library.items} links={library.links} rootColors={library.rootColors} existingTags={library.existingTags} query={deferredQuery} onApi={setGraph} focusId={focusId} onFocused={() => setFocusId(null)} review={review} onReview={reviewTo} onDeleted={reviewDeleted} />
        </section>
      ) : (
      <section aria-label="Graph canvas" className="flex flex-1 items-center justify-center px-6 pb-40 pt-28 sm:pb-28">
        <div className="max-w-xs text-center">
          <pre aria-hidden="true" className="mb-7 font-mono text-sm leading-6 text-muted-foreground">{constellation}</pre>
          <h1 className="text-2xl sm:text-3xl">{tagView === "popular" ? "Popular, picked for you." : "Room for inspiration."}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{tagView === "popular" ? "Loading a curated collection of design inspiration…" : <>Your links, ideas and discoveries.<br />A little more connected.</>}</p>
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
        onSaved={showMine}
        onBulkAdded={reviewAdded}
      />
      <WorkspacePanels panel={panel} onClose={() => setPanel(null)} email={email} onReturnFocus={() => returnFocus.current?.focus()} anchorRef={dock} query={query} onQueryChange={setQuery} results={found?.size ?? null} suggestion={suggestion} backgroundMotion={backgroundMotion} onBackgroundMotionChange={setBackgroundMotion} />
    </div>
  );
}
