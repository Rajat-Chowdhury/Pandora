"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { checkLinks, clearTags, deleteItems, saveItem } from "@/app/app/actions";
import { addWithAi, getAiStatus, smartSearch, tagOrphans, tagPending } from "@/app/app/ai-actions";
import { ChevronLeft, ChevronRight, CloudAlert, Maximize, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useQueryStates } from "nuqs";
import { ToggleGroup } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AddDialog } from "@/components/add-dialog";
import { WorkspacePanels, type WorkspacePanel } from "@/components/workspace-panels";
import { deferDelete, DELETE_UNDO_MS } from "@/lib/deferred-delete";
import { Shortcuts } from "@/components/shortcuts";
import { TagManager } from "@/components/tag-manager";
import { ProfileMenu } from "@/components/profile-menu";
import type { GraphApi } from "@/components/graph-canvas";
import { didYouMean, searchItems, type GraphItem } from "@/lib/graph";
import { graphView } from "@/lib/graph-view";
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
  const [addRipple, setAddRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const [query, setQuery] = useState("");
  const [dismissedSearch, setDismissedSearch] = useState<string | null>(null);
  // Search runs once typing has paused for 1 s (D-101), not on every keystroke; clearing applies at once.
  const [deferredQuery, setDeferredQuery] = useState(query);
  useEffect(() => {
    const wait = setTimeout(() => setDeferredQuery(query), query.trim() ? 1000 : 0);
    return () => clearTimeout(wait);
  }, [query]);
  const [captureBusy, setCaptureBusy] = useState(false);
  const [popularBusy, setPopularBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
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
  const [pendingDeletes, setPendingDeletes] = useState(() => new Set<string>());
  const deletions = useRef(new Map<string, () => boolean>());
  useEffect(() => {
    const pending = deletions.current;
    return () => { for (const [id, cancel] of pending) { cancel(); toast.dismiss("delete-" + id); } };
  }, []);
  const items = useMemo(() => library?.items?.filter((item) => !pendingDeletes.has(item.id)), [library?.items, pendingDeletes]);
  // The Search panel's result count and "did you mean" use the same search the graph dims by.
  const searched = tagView === "popular" ? popular?.items : items;
  const found = useMemo(() => searchItems(searched ?? [], deferredQuery), [searched, deferredQuery]);
  const suggestion = useMemo(() => (found?.size === 0 ? didYouMean(searched ?? [], deferredQuery) : null), [found, searched, deferredQuery]);
  const showMine = (id: string) => {
    setTagView("your-tags");
    setFocusId(id);
  };

  // Filters panel, kept in the URL (D-109).
  const [view, setView] = useQueryStates(graphView, { history: "replace" });
  const counts = useMemo(() => ({ dead: (items ?? []).filter((i) => i.health === "dead").length, untagged: (items ?? []).filter((i) => !i.tags.length).length }), [items]);

  // Smart search (D-107): Enter or "Ask your AI" has your AI read the query; typing alone stays on the free fuzzy search.
  const [{ ready: aiReady, dismissed: aiNoticeDismissed }, setAiState] = useState<{ ready: boolean | null; dismissed: boolean }>({ ready: null, dismissed: false });
  useEffect(() => {
    let active = true;
    const update = (ready: boolean) => { if (active) setAiState((state) => ({ ready, dismissed: ready ? false : state.dismissed })); };
    const refresh = () => {
      if (!navigator.onLine) return update(false);
      getAiStatus().then((s) => update(navigator.onLine && s.connected && s.status === "ok")).catch(() => update(false));
    };
    const offline = () => update(false);
    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", offline);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("online", refresh); window.removeEventListener("offline", offline); window.removeEventListener("focus", refresh); };
  }, [panel]);
  const [smart, setSmart] = useState<{ query: string; ids: string[]; reading: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const askAi = async () => {
    const q = query.trim();
    if (!q || asking || !aiReady) return;
    setAsking(true);
    setDeferredQuery(query);
    try {
      const res = await smartSearch(q);
      if ("error" in res) toast.error(res.error);
      else setSmart({ query: q, ids: res.ids, reading: res.reading });
    } finally {
      setAsking(false);
    }
  };
  const smartIds = useMemo(
    () => (smart && tagView === "your-tags" && smart.query === deferredQuery.trim() ? new Set(smart.ids.filter((id) => items?.some((i) => i.id === id))) : null),
    [smart, tagView, deferredQuery, items],
  );
  const searchHits = smartIds ?? found; // D-154: an empty AI answer stays empty, never padded with fuzzy matches
  // Dead / Untagged views narrow whatever search is active.
  const lit = useMemo(() => {
    if (tagView !== "your-tags" || view.show === "all") return searchHits;
    const only = new Set((items ?? []).filter((i) => (view.show === "dead" ? i.health === "dead" : !i.tags.length)).map((i) => i.id));
    return searchHits ? new Set([...only].filter((id) => searchHits.has(id))) : only;
  }, [tagView, view.show, items, searchHits]);

  const [resultCursor, setResultCursor] = useState<{ key: string; id: string } | null>(null);
  const resultKey = JSON.stringify([tagView, deferredQuery, view.show]);
  const resultIds = useMemo(() => {
    if (!query.trim() || query !== deferredQuery || asking) return [];
    const matches = tagView === "your-tags" ? lit : found;
    return (searched ?? []).filter((item) => matches?.has(item.id)).map((item) => item.id);
  }, [query, deferredQuery, asking, tagView, lit, found, searched]);
  const resultIndex = Math.max(0, resultCursor?.key === resultKey ? resultIds.indexOf(resultCursor.id) : 0);
  const resultId = resultIds[resultIndex] ?? null;
  const navigateResult = (index: number) => {
    if (resultIds[index]) setResultCursor({ key: resultKey, id: resultIds[index] });
  };

  // Re-tag library (D-108): your AI tags every untagged link; one Undo, then the 1/20 pager to check them.
  const [tagging, setTagging] = useState(false);
  const tagUntagged = async () => {
    setTagging(true);
    const ids: string[] = [];
    const tried: string[] = [];
    try {
      for (let round = 0; round < 50; round++) {
        const res = await tagOrphans(tried);
        if ("error" in res) return void toast.error(res.error);
        if ("aiError" in res) return void toast.error(`${res.aiError.error}${ids.length ? ` ${ids.length} were tagged before it stopped.` : ""}`);
        ids.push(...res.tagged);
        tried.push(...res.tried);
        if (!res.remaining || !res.tried.length) break;
      }
    } finally {
      setTagging(false);
      if (ids.length) {
        toast.success(`${ids.length} link${ids.length === 1 ? "" : "s"} tagged`, {
          duration: 10_000,
          action: {
            label: "Undo",
            onClick: async () => {
              const undo = await clearTags(ids);
              if ("error" in undo) return void toast.error(undo.error);
              toast("Tags removed again");
              router.refresh();
            },
          },
        });
        router.refresh();
        setPanel(null);
        reviewAdded(ids);
      } else if (!tried.length) toast("Nothing to tag: every link has tags.");
    }
  };
  const removeDead = async () => {
    const ids = (items ?? []).filter((i) => i.health === "dead").map((i) => i.id);
    const res = await deleteItems(ids);
    if ("error" in res) return void toast.error(res.error);
    toast(`Removed ${res.deleted} dead link${res.deleted === 1 ? "" : "s"}`);
    setView({ show: "all" });
    router.refresh();
  };

  const [shortcutsOpen, setShortcutsOpen] = useState(false);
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

  const [managingTags, setManagingTags] = useState(false);
  const deleteNode = (item: GraphItem) => {
    if (deletions.current.has(item.id)) return;
    const showAgain = () => setPendingDeletes((pending) => { const next = new Set(pending); next.delete(item.id); return next; });
    setPendingDeletes((pending) => new Set(pending).add(item.id));
    // shortcut: reloading during the Undo window cancels this deletion; use persistent trash if cross-session Undo is needed.
    const cancel = deferDelete(() => {
      deletions.current.delete(item.id);
      toast.dismiss("delete-" + item.id);
      void (async () => {
        try {
          const result = await deleteItems([item.id]);
          if ("error" in result) { showAgain(); toast.error(result.error); return; }
          reviewDeleted(item.id);
          router.refresh();
        } catch {
          showAgain();
          toast.error("Couldn't delete. The link is back; try again.");
        } finally { toast.dismiss("delete-" + item.id); }
      })();
    });
    deletions.current.set(item.id, cancel);
    toast("Deleted “" + item.title + "”", { id: "delete-" + item.id, duration: DELETE_UNDO_MS, action: { label: "Undo", onClick: () => {
      if (!cancel()) return;
      deletions.current.delete(item.id);
      showAgain();
      toast("Link restored");
    } } });
  };

  // Back online, or on open: save links queued offline, then let the AI tag what it missed while down (D-103).
  useEffect(() => {
    let syncing = false;
    const sync = async () => {
      if (!navigator.onLine || syncing) return;
      syncing = true;
      setSyncBusy(true);
      try {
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
        // Monthly dead-link check (D-106): a few links per open, each at most once a month.
        let checked = 0;
        let dead = 0;
        try {
          for (let round = 0; round < 20; round++) {
            const res = await checkLinks();
            checked += res.checked;
            dead += res.dead;
            if (!res.remaining) break;
          }
        } catch {
          // offline again: the next open catches up
        }
        if (dead) toast(`${dead} link${dead === 1 ? " looks" : "s look"} dead`, { action: { label: "Review", onClick: () => void setView({ show: "dead" }) } });
        if (saved || tagged || checked) router.refresh();
      } finally {
        syncing = false;
        setSyncBusy(false);
      }
    };
    void sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [router, setView]);
  const addFromPopular = async (item: GraphItem) => {
    const seed = popular?.seed.find((s) => s.url === item.url);
    if (!seed) return;
    setPopularBusy(true);
    try {
      const res = await saveItem({ ...seed, note: item.note ?? undefined });
      if (!("id" in res) && !res.duplicateId) return void toast.error(res.error);
      const id = "id" in res ? res.id : res.duplicateId!;
      toast.success("id" in res ? `Added “${item.title}” to your library` : "Already in your library", { action: { label: "Show", onClick: () => showMine(id) } });
      router.refresh();
    } finally {
      setPopularBusy(false);
    }
  };
  // Any graph with nodes on screen (yours, or Popular) gets the flat canvas: no full-screen mesh behind nodes (D-120).
  const populated = Boolean(library?.itemCount) || (tagView === "popular" && !!popular);
  const busy = captureBusy || popularBusy || syncBusy || asking || tagging || query !== deferredQuery || (tagView === "popular" && !popular);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  function openPanel(next: WorkspacePanel) {
    returnFocus.current = document.activeElement as HTMLElement;
    setPanel(next);
  }

  // Shortcuts (Phase 3 slice 2; N / Ctrl+K live in the Add dialog, Esc in the canvas). The `?` dialog lists them.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        searchInput.current?.focus();
      } else if (e.key === "?") setShortcutsOpen(true);
      else if (e.key === "f" || e.key === "F") graph?.fit();
      else if (resultIds.length && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        navigateResult(resultIndex + (e.key === "ArrowLeft" ? -1 : 1));
      }
      else if (review && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        const next = review.index + (e.key === "ArrowRight" ? 1 : -1);
        if (next >= 0 && next < review.ids.length) reviewTo(next);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  // One Add pill everywhere (D-140): centred on the empty canvas, in the dock's place once there are nodes.
  const empty = tagView === "your-tags" && !items?.length;
  const addProps = {
    existingTags: library?.existingTags,
    library: items, // duplicates are caught before anything is sent (D-141)
    rootColors: library?.rootColors,
    initialUrl: library?.sharedUrl,
    onSaved: showMine,
    onBulkAdded: reviewAdded,
    onBusyChange: setCaptureBusy,
    onSettings: () => { returnFocus.current = profileTrigger.current; setPanel("settings"); },
  };
  const panels = (<WorkspacePanels onSettings={() => { returnFocus.current = profileTrigger.current; setPanel("settings"); }} panel={panel} onClose={() => setPanel(null)} email={email} onReturnFocus={() => returnFocus.current?.focus()} anchorRef={dock} query={query} onQueryChange={(q) => (setQuery(q), setSmart(null))} results={searchHits?.size ?? null} suggestion={suggestion} backgroundMotion={backgroundMotion} onBackgroundMotionChange={setBackgroundMotion}
        onAskAi={aiReady && tagView === "your-tags" ? askAi : undefined} asking={asking} reading={smartIds ? (smartIds.size ? smart!.reading || null : "Your AI found no link that matches all of that.") : null}
        view={view} onViewChange={setView} counts={counts} onTagUntagged={aiReady ? tagUntagged : undefined} tagging={tagging} onRemoveDead={removeDead} onManageTags={tagView === "your-tags" && library?.existingTags.length ? () => { setPanel(null); setManagingTags(true); } : undefined} />);
  return (
    <div data-populated={populated} data-loading={busy} data-background-motion={backgroundMotion} className="workspace relative isolate flex h-full min-h-96 flex-col overflow-hidden bg-background">
      {!populated && <div aria-hidden="true" className="workspace-aura pointer-events-none absolute inset-0 -z-10"><WorkspaceMesh animated={backgroundMotion} /></div>}
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 p-4 sm:p-6">
        <ToggleGroup.Root type="single" value={tagView} onValueChange={(value) => { if (value) setTagView(value); }} aria-label="Tag view" className="workspace-top-tabs inline-flex gap-1 rounded-full border p-1">
          <ToggleGroup.Item value="popular" className="rounded-full px-3 py-2 text-xs text-muted-foreground hover:text-foreground data-[state=on]:bg-foreground/10 data-[state=on]:text-foreground">Popular</ToggleGroup.Item>
          <ToggleGroup.Item value="your-tags" className="rounded-full px-3 py-2 text-xs text-muted-foreground hover:text-foreground data-[state=on]:bg-foreground/10 data-[state=on]:text-foreground">Your tags</ToggleGroup.Item>
        </ToggleGroup.Root>
        <ProfileMenu email={email} avatarUrl={avatarUrl} signOutAction={signOutAction} onPanel={(next) => { returnFocus.current = profileTrigger.current; setPanel(next); }} triggerRef={profileTrigger} />
      </header>
      {tagView === "popular" && popular ? (
        <section aria-label="Popular graph" className="relative isolate flex-1">
          <GraphCanvas key="popular" items={popular.items} rootColors={popular.rootColors} query={deferredQuery} matches={found} focusId={resultId} onApi={setGraph} onAdd={addFromPopular} />
        </section>
      ) : tagView === "your-tags" && items?.length ? (
        <section aria-label="Graph canvas" className="relative isolate flex-1">
          <GraphCanvas key="mine" items={items} links={library!.links} rootColors={library!.rootColors} existingTags={library!.existingTags} query={deferredQuery} onApi={setGraph} focusId={focusId ?? resultId} onFocused={() => setFocusId(null)} review={review} onReview={reviewTo} onDelete={deleteNode} matches={lit} display={view} />
        </section>
      ) : (
      <section aria-label="Graph canvas" className="flex flex-1 items-center justify-center px-6 pb-40 pt-28 sm:pb-28">
        {tagView === "your-tags" ? <div className="w-full max-w-2xl text-center">
          <h1 className="font-sans text-3xl font-normal tracking-tight sm:text-4xl">What inspired you?</h1>
          <div className="mt-10 text-left">
            <AddDialog {...addProps} persistent open onOpenChange={(open) => !open && setPanel(null)} />
          </div>
        </div> : <div className="max-w-xs text-center">
          <pre aria-hidden="true" className="mb-7 font-mono text-sm leading-6 text-muted-foreground">{constellation}</pre>
          <h1 className="text-2xl sm:text-3xl">Popular, picked for you.</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Loading a curated collection of design inspiration…</p>
          <p className="mt-5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Graph view · UI preview
          </p>
        </div>}
      </section>
      )}
      {/* The empty canvas has one action, Add, and it's already centre stage: no dock (D-140). */}
      {!empty && <div className="absolute inset-x-0 bottom-0 z-10 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
        <div className="workspace-dock-shell relative isolate mx-auto w-full" data-mode="composer">
        {populated && <div aria-hidden="true" className="workspace-aura pointer-events-none absolute -z-10"><WorkspaceMesh dock animated={backgroundMotion} /></div>}
        {addRipple && <span key={addRipple.id} aria-hidden="true" className="workspace-add-ripple" style={{ left: addRipple.x, top: addRipple.y }} onAnimationEnd={() => setAddRipple(null)} />}
        {/* D-121: Add turns the dock into a pill; the dock's buttons come back when it closes. */}
        <AddDialog
          {...addProps}
          open={panel === "add"}
          // Closing the pill brings the dock back; focus returns to where you were (Add new, usually).
          onOpenChange={(open) => (open ? openPanel("add") : (setPanel(null), requestAnimationFrame(() => returnFocus.current?.focus())))}
        />
        {!panel && aiReady === false && !aiNoticeDismissed && <div role="status" aria-label="AI offline" className="workspace-notice mx-auto mb-2 flex w-fit max-w-full items-center gap-2 rounded-xl border p-1.5 text-xs">
          <CloudAlert aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span>AI offline. Search still works.</span>
          <Button variant="outline" size="xs" onClick={addProps.onSettings}>Settings</Button>
          <Button variant="ghost" size="icon-xs" aria-label="Dismiss AI offline notice" onClick={() => { setAiState((state) => ({ ...state, dismissed: true })); searchInput.current?.focus(); }}><X aria-hidden /></Button>
        </div>}
        {!panel && !busy && query.trim() && query === deferredQuery && dismissedSearch !== query && (tagView === "your-tags" ? lit : found)?.size === 0 && <div role="status" aria-label="No search results" className="workspace-notice mx-auto mb-2 flex w-fit max-w-full items-center gap-2 rounded-xl border p-1.5 text-xs">
          <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span>No results found.</span>
          <Button variant="ghost" size="icon-xs" aria-label="Dismiss no results notice" onClick={() => { setDismissedSearch(query); searchInput.current?.focus(); }}><X aria-hidden /></Button>
        </div>}
        {asking && <p role="status" className="sr-only">Your AI is reading it…</p>}
        <div ref={dock} role="toolbar" aria-label="Canvas tools" hidden={panel === "add" || panel === "search"} className="workspace-dock workspace-composer mx-auto flex w-full max-w-full items-center gap-1 rounded-2xl border bg-card p-2 focus-within:border-foreground/30">
          <Button size="icon" className="workspace-add size-10 overflow-hidden rounded-lg" aria-label="Add new" title="Add new" aria-haspopup="dialog" aria-expanded={panel === "add"} onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty("--pointer-x", `${event.clientX - bounds.left}px`);
            event.currentTarget.style.setProperty("--pointer-y", `${event.clientY - bounds.top}px`);
          }} onClick={(event) => {
            if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
              const button = event.currentTarget.getBoundingClientRect();
              const shell = event.currentTarget.closest(".workspace-dock-shell")!.getBoundingClientRect();
              setAddRipple({ x: (event.detail ? event.clientX : button.left + button.width / 2) - shell.left,
                y: (event.detail ? event.clientY : button.top + button.height / 2) - shell.top, id: performance.now() });
            }
            openPanel(panel === "add" ? null : "add");
          }}><Plus aria-hidden="true" /></Button>
          <div className="relative min-w-0 flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input ref={searchInput} aria-label="Search inspirations" type="search" autoComplete="off" placeholder="Search your inspirations…" value={query} onChange={(event) => { setQuery(event.target.value); setSmart(null); setDismissedSearch(null); }} onKeyDown={(event) => { if (event.key === "Enter" && aiReady && tagView === "your-tags" && !asking) { event.preventDefault(); askAi(); } if (event.key === "Escape") { event.stopPropagation(); setQuery(""); setSmart(null); searchInput.current?.blur(); } }} className="h-10 min-w-0 border-0 bg-transparent shadow-none focus-visible:ring-0" />
          </div>
          {resultIds.length > 0 && <div role="group" aria-label="Search result navigation" className="flex shrink-0 items-center gap-0.5">
            <Button variant="ghost" size="icon" className="size-8" aria-label="Previous search result" disabled={resultIndex === 0} onClick={() => navigateResult(resultIndex - 1)}><ChevronLeft aria-hidden /></Button>
            <span role="status" aria-label="Search result position" className="min-w-10 text-center font-mono text-xs tabular-nums">{resultIndex + 1} / {resultIds.length}</span>
            <Button variant="ghost" size="icon" className="size-8" aria-label="Next search result" disabled={resultIndex === resultIds.length - 1} onClick={() => navigateResult(resultIndex + 1)}><ChevronRight aria-hidden /></Button>
          </div>}
          <Button variant="ghost" size="icon" className="size-10" aria-label="Filters" title="Filters" aria-haspopup="dialog" aria-expanded={panel === "filters"} onClick={() => openPanel(panel === "filters" ? null : "filters")}><SlidersHorizontal aria-hidden="true" /></Button>
          <Button disabled={!graph} onClick={() => graph?.fit()} variant="ghost" size="icon" className="size-10" aria-label="Reset view" title="Fit all nodes, or the current search and filter matches"><Maximize aria-hidden="true" /></Button>
        </div>
        {panels}
        </div>
      </div>}
      {empty && panels}


      <TagManager open={managingTags} onOpenChange={setManagingTags} tags={library?.existingTags ?? []} items={items ?? []} rootColors={library?.rootColors ?? []} />
      <Shortcuts open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}
