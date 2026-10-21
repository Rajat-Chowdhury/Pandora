"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { checkLinks, clearTags, deleteItems, saveItem } from "@/app/app/actions";
import { addWithAi, getAiStatus, moveAiUp, smartSearch, tagOrphans, tagPending } from "@/app/app/ai-actions";
import { AI_SWITCH_EVENT, announceAiSwitch, PROVIDER_LABEL, switchReason } from "@/lib/ai-notice";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SharePrompt } from "@/components/share-prompt";
import type { AiSwitch, Provider } from "@/lib/ai";
import { ChevronLeft, ChevronRight, CloudAlert, Search, Sparkle, X } from "lucide-react";
import { useQueryStates } from "nuqs";
import { DockAura } from "@/components/dock-aura";
import { TagViewTabs } from "@/components/tag-view-tabs";
import { WorkspaceLoader, WorkspaceStartup } from "@/components/workspace-loader";
import { Button } from "@/components/ui/button";
import { SearchComposer } from "@/components/search-composer";
import { AddDialog } from "@/components/add-dialog";
import { WorkspacePanels, type WorkspacePanel } from "@/components/workspace-panels";
import { deferDelete, DELETE_UNDO_MS } from "@/lib/deferred-delete";
import { Shortcuts } from "@/components/shortcuts";
import { TagManager } from "@/components/tag-manager";
import { ProfileMenu } from "@/components/profile-menu";
import type { GraphApi } from "@/components/graph-canvas";
import { searchItems, type GraphItem } from "@/lib/graph";
import { graphView } from "@/lib/graph-view";
import { takeQueued, queueAdd } from "@/lib/pending-adds";
import { toPopular, type PopularSeed } from "@/lib/popular";

const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });
const GraphCanvas = dynamic(() => import("@/components/graph-canvas"), { ssr: false, loading: () => <WorkspaceLoader /> }); // canvas + d3 need the browser; first open only, so no delay

type Library = { existingTags: string[]; rootColors: [string, string][]; itemCount: number; items?: GraphItem[]; links?: { source: string; target: string }[]; sharedUrl?: string; askToShare?: boolean };

export function Workspace({ email, name, avatarUrl, profileAvatar, interests, signOutAction, library: given }: { email: string; name?: string; avatarUrl?: string; profileAvatar?: string; interests?: string[]; signOutAction?: () => Promise<void>; library?: Library | Promise<Library> }) {
  const startup = useContext(WorkspaceStartup);
  const finishStartup = startup?.finish;
  // The library can arrive after the shell (D-234): tabs and profile first, the canvas loader until it's here.
  // A refresh hands over a new promise; the previous library stays on screen meanwhile.
  const streamed = given && "then" in given ? given : null;
  const [arrived, setArrived] = useState<Library>();
  const library = streamed ? arrived : (given as Library | undefined);
  const [panel, setPanel] = useState<WorkspacePanel>(library?.sharedUrl ? "add" : null);
  const openedShared = useRef(false);
  useEffect(() => {
    streamed?.then((next) => {
      setArrived(next);
      if (next.sharedUrl && !openedShared.current) setPanel("add"); // a shared link opens Add once
      openedShared.current = true;
    });
  }, [streamed]);
  const [query, setQuery] = useState("");
  const [dismissedSearch, setDismissedSearch] = useState<string | null>(null);
  const [submittedQuery, setSubmittedQuery] = useState("");
  const searchVersion = useRef(0);
  const [searchHeight, setSearchHeight] = useState(58);
  const [captureBusy, setCaptureBusy] = useState(false);
  const [keepAura, setKeepAura] = useState(false);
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
  useEffect(() => {
    if (library && !items?.length) finishStartup?.();
  }, [library, items, finishStartup]);
  // The Search panel's result count and "did you mean" use the same search the graph dims by.
  const searched = tagView === "popular" ? popular?.items : items;
  const found = useMemo(() => searchItems(searched ?? [], submittedQuery), [searched, submittedQuery]);
  const showMine = (id: string) => {
    setTagView("your-tags");
    setFocusId(id);
  };

  // Filters panel, kept in the URL (D-109).
  const [view, setView] = useQueryStates(graphView, { history: "replace" });
  const counts = useMemo(() => ({ favorites: (items ?? []).filter((i) => i.favorite).length, dead: (items ?? []).filter((i) => i.health === "dead").length, untagged: (items ?? []).filter((i) => !i.tags.length).length }), [items]);

  // Draft edits leave the last submitted results intact; sending uses AI when available.
  const [{ ready: aiReady, dismissed: aiNoticeDismissed }, setAiState] = useState<{ ready: boolean | null; dismissed: boolean }>({ ready: null, dismissed: false });
  // A provider failed and the next one answered (D-185, D-186): ask above the search box whether to switch for good.
  // One working alternative: "Switch now" makes it first. Several: pick one from a list, then switch.
  const [aiSwitch, setAiSwitch] = useState<(AiSwitch & { options: { provider: Provider; model: string | null }[]; choice: Provider }) | null>(null);
  useEffect(() => {
    const show = (event: Event) => {
      const detail = (event as CustomEvent<AiSwitch>).detail;
      getAiStatus()
        .then((s) => (s.connected ? s.connections.filter((c) => c.provider !== detail.from && c.status === "ok") : []))
        .catch(() => [])
        .then((working) => {
          const options = working.length ? working.map(({ provider, model }) => ({ provider, model })) : [{ provider: detail.to, model: null }];
          setAiSwitch({ ...detail, options, choice: detail.to });
        });
    };
    window.addEventListener(AI_SWITCH_EVENT, show);
    return () => window.removeEventListener(AI_SWITCH_EVENT, show);
  }, []);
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
  const updateQuery = (value: string) => {
    setQuery(value);
    setDismissedSearch(null);
    if (!value.trim()) {
      searchVersion.current++;
      setSubmittedQuery("");
      setSmart(null);
      setAsking(false);
    }
  };
  const submitSearch = async () => {
    const q = query.trim();
    if (!q || asking) return;
    const version = ++searchVersion.current;
    setSubmittedQuery(q);
    setResultCursor(null);
    setSmart(null);
    setDismissedSearch(null);
    if (!aiReady || tagView !== "your-tags") return;
    setAsking(true);
    try {
      const res = await smartSearch(q);
      announceAiSwitch(res);
      if (version !== searchVersion.current) return;
      if ("error" in res) toast.error(res.error);
      else setSmart({ query: q, ids: res.ids, reading: res.reading });
    } catch {
      if (version === searchVersion.current) toast.error("Search couldn't complete. Try again.");
    } finally {
      if (version === searchVersion.current) setAsking(false);
    }
  };
  const smartIds = useMemo(
    () => (smart && tagView === "your-tags" && smart.query.trim() === submittedQuery.trim() ? new Set(smart.ids.filter((id) => items?.some((i) => i.id === id))) : null),
    [smart, tagView, submittedQuery, items],
  );
  const searchHits = smartIds ?? found; // D-154: an empty AI answer stays empty, never padded with fuzzy matches
  // Dead / Untagged views narrow whatever search is active.
  const lit = useMemo(() => {
    if (tagView !== "your-tags" || view.show === "all") return searchHits;
    const only = new Set((items ?? []).filter((i) => (view.show === "favorites" ? i.favorite : view.show === "dead" ? i.health === "dead" : !i.tags.length)).map((i) => i.id));
    return searchHits ? new Set([...only].filter((id) => searchHits.has(id))) : only;
  }, [tagView, view.show, items, searchHits]);

  const [resultCursor, setResultCursor] = useState<{ key: string; id: string } | null>(null);
  const resultKey = JSON.stringify([tagView, submittedQuery, view.show]);
  const resultIds = useMemo(() => {
    if (!query.trim() || query.trim() !== submittedQuery || asking) return [];
    const matches = tagView === "your-tags" ? lit : found;
    return (searched ?? []).filter((item) => matches?.has(item.id)).map((item) => item.id);
  }, [query, submittedQuery, asking, tagView, lit, found, searched]);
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
        announceAiSwitch(res);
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
              announceAiSwitch(res);
              if ("added" in res) saved += res.added.length;
              else if ("aiError" in res && "id" in (await saveItem({ url, tags: [] }))) saved++; // no AI connected: an orphan you tag yourself
            } catch {
              queued.slice(i).forEach(queueAdd); // still offline after all: keep the rest for next time
              break;
            }
          }
          for (let round = 0; round < 10; round++) {
            const res = await tagPending();
            announceAiSwitch(res);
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
  const populated = Boolean(library?.itemCount) || (tagView === "popular" && !!popular) || !library; // flat canvas behind the loader too
  const busy = captureBusy || popularBusy || syncBusy || asking || tagging || (tagView === "popular" && !popular);
  useEffect(() => {
    // Keep the mesh through the existing fade, then release its WebGL context while idle.
    const timer = setTimeout(() => setKeepAura(busy), busy ? 0 : 900);
    return () => clearTimeout(timer);
  }, [busy]);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLTextAreaElement>(null);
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
  const panels = (<WorkspacePanels panel={panel} onClose={() => setPanel(null)} email={email} name={name} profileAvatar={profileAvatar} interests={interests} onReturnFocus={() => { if (returnFocus.current?.isConnected) returnFocus.current.focus(); else searchInput.current?.focus(); }} anchorRef={dock} backgroundMotion={backgroundMotion} onBackgroundMotionChange={setBackgroundMotion}
        view={view} onViewChange={setView} counts={counts} onTagUntagged={aiReady ? tagUntagged : undefined} tagging={tagging} onRemoveDead={removeDead} onManageTags={tagView === "your-tags" && library?.existingTags.length ? () => { setPanel(null); setManagingTags(true); } : undefined} />);
  return (
    <div data-populated={populated} data-loading={busy} data-background-motion={backgroundMotion} className="workspace relative isolate flex h-full min-h-96 flex-col overflow-hidden bg-background">
      {!populated && <div aria-hidden="true" className="workspace-aura workspace-empty-aura pointer-events-none absolute -z-10"><WorkspaceMesh animated={backgroundMotion} /></div>}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 p-4 sm:p-6 [&>*]:pointer-events-auto">
        <TagViewTabs value={tagView} hintPopular={empty && !!library} onValueChange={(value) => { searchVersion.current++; setAsking(false); setSmart(null); setTagView(value); }} />
        <ProfileMenu busy={busy} email={email} name={name} avatarUrl={avatarUrl} signOutAction={signOutAction} onPanel={(next) => { returnFocus.current = profileTrigger.current; setPanel(next); }} triggerRef={profileTrigger} />
      </header>
      {(tagView === "popular" && !popular) || (tagView === "your-tags" && !library) ? (
        <section aria-label="Graph canvas" className="relative flex-1">
          {/* Your tags is the first thing you see: no delay. A switch to Popular shows it only past 400 ms. */}
          <WorkspaceLoader key={tagView} delay={tagView === "popular" ? 400 : 0} label={tagView === "popular" ? "Loading Popular" : undefined} />
        </section>
      ) : tagView === "popular" && popular ? (
        <section aria-label="Popular graph" className="relative isolate flex-1">
          <GraphCanvas key="popular" items={popular.items} rootColors={popular.rootColors} query={submittedQuery} matches={found} focusId={resultId} onApi={setGraph} onAdd={addFromPopular} />
        </section>
      ) : tagView === "your-tags" && items?.length ? (
        <section aria-label="Graph canvas" className="relative isolate flex-1">
          <GraphCanvas onReady={finishStartup} key="mine" items={items} links={library!.links} rootColors={library!.rootColors} existingTags={library!.existingTags} query={submittedQuery} onApi={setGraph} focusId={focusId ?? resultId} onFocused={() => setFocusId(null)} review={review} onReview={reviewTo} onDelete={deleteNode} matches={lit} display={view} />
        </section>
      ) : (
      <section aria-label="Graph canvas" className="flex flex-1 items-center justify-center px-6 pb-40 pt-28 sm:pb-28">
        <div className="w-full max-w-2xl text-center">
          <h1 className="text-3xl sm:text-4xl">What inspired you?</h1>
          <div className="mt-10 text-left">
            <AddDialog {...addProps} persistent open onOpenChange={(open) => !open && setPanel(null)} />
          </div>
        </div>
      </section>
      )}
      {/* The empty canvas has one action, Add, and it's already centre stage: no dock (D-140). */}
      {!empty && <div className="absolute inset-x-0 bottom-0 z-10 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
        <div className="workspace-dock-shell relative isolate mx-auto w-full" data-mode="composer">
        {populated && <DockAura active={busy || keepAura} animated={backgroundMotion} height={!panel ? searchHeight : undefined} />}
        {/* D-121: Add turns the dock into a pill; the dock's buttons come back when it closes. */}
        <AddDialog
          {...addProps}
          open={panel === "add"}
          // Closing the pill brings the dock back; focus returns to where you were (Add new, usually).
          onOpenChange={(open) => (open ? openPanel("add") : (setPanel(null), requestAnimationFrame(() => returnFocus.current?.focus())))}
        />
        {!panel && library?.askToShare && <SharePrompt />}
        {(!panel || panel === "add") && aiSwitch && <div role="status" aria-label="AI provider switched" className="workspace-notice mx-auto mb-2 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl border p-1.5 text-xs">
          <Sparkle aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span>{switchReason(aiSwitch)} {aiSwitch.options.length > 1 ? "Switch to another model?" : `Switch to ${PROVIDER_LABEL[aiSwitch.choice]}?`}</span>
          {aiSwitch.options.length > 1 && (
            <Select value={aiSwitch.choice} onValueChange={(value) => setAiSwitch((current) => current && { ...current, choice: value as Provider })}>
              <SelectTrigger size="sm" aria-label="Model to switch to" className="h-7 max-w-56 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent position="popper">
                {aiSwitch.options.map((o) => <SelectItem key={o.provider} value={o.provider}>{PROVIDER_LABEL[o.provider]}{o.model ? ` · ${o.model}` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" size="xs" onClick={async () => {
            const choice = aiSwitch.choice;
            const res = await moveAiUp(choice, true).catch(() => ({ error: "Couldn't reach Pandora. Try again." }));
            if ("error" in res) return void toast.error(res.error);
            toast.success(`Switched to ${PROVIDER_LABEL[choice]}. It's tried first from now on.`);
            setAiSwitch(null);
          }}>Switch now</Button>
          <Button variant="ghost" size="icon-xs" aria-label="Dismiss provider switch notice" onClick={() => { setAiSwitch(null); searchInput.current?.focus(); }}><X aria-hidden /></Button>
        </div>}
        {!panel && aiReady === false && !aiNoticeDismissed && <div role="status" aria-label="AI offline" className="workspace-notice mx-auto mb-2 flex w-fit max-w-full items-center gap-2 rounded-xl border p-1.5 text-xs">
          <CloudAlert aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span>AI offline. Search still works.</span>
          <Button variant="outline" size="xs" onClick={addProps.onSettings}>Settings</Button>
          <Button variant="ghost" size="icon-xs" aria-label="Dismiss AI offline notice" onClick={() => { setAiState((state) => ({ ...state, dismissed: true })); searchInput.current?.focus(); }}><X aria-hidden /></Button>
        </div>}
        {!panel && !busy && query.trim() && query.trim() === submittedQuery && dismissedSearch !== query && (tagView === "your-tags" ? lit : found)?.size === 0 && <div role="status" aria-label="No search results" className="workspace-notice mx-auto mb-2 flex w-fit max-w-full items-center gap-2 rounded-xl border p-1.5 text-xs">
          <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span>No results found.</span>
          <Button variant="ghost" size="icon-xs" aria-label="Dismiss no results notice" onClick={() => { setDismissedSearch(query); searchInput.current?.focus(); }}><X aria-hidden /></Button>
        </div>}
        {asking && <p role="status" className="sr-only">Your AI is reading it…</p>}
        <div hidden={panel === "add"}>
          <SearchComposer value={query} onChange={updateQuery} onSubmit={() => void submitSearch()} pending={asking}
            onAdd={() => openPanel("add")} onFilters={() => openPanel(panel === "filters" ? null : "filters")} filtersOpen={panel === "filters"}
            onFit={() => graph?.fit()} canFit={!!graph} inputRef={searchInput} dockRef={dock} onHeight={setSearchHeight}>
          {resultIds.length > 0 && <div role="group" aria-label="Search result navigation" className="flex shrink-0 items-center gap-0.5">
            <Button variant="ghost" size="icon" className="size-8" type="button" aria-label="Previous search result" disabled={resultIndex === 0} onClick={() => navigateResult(resultIndex - 1)}><ChevronLeft aria-hidden /></Button>
            <span role="status" aria-label="Search result position" className="min-w-10 text-center font-mono text-xs tabular-nums">{resultIndex + 1} / {resultIds.length}</span>
            <Button variant="ghost" size="icon" className="size-8" type="button" aria-label="Next search result" disabled={resultIndex === resultIds.length - 1} onClick={() => navigateResult(resultIndex + 1)}><ChevronRight aria-hidden /></Button>
          </div>}
          </SearchComposer>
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
