"use client";
import {OfflineSync,usePendingEdits,useResourceActions} from "@/components/offline-sync";
import {overlayEdits} from "@/lib/offline-edits";
import { refreshWorkspace } from "@/lib/tab-sync";
import {OperationSync,useWorkspaceOperation} from "@/components/workspace-operation";
import { TabSync, useTabState } from "@/components/tab-sync";
import type { AccountIdentity } from "@/lib/auth-entry";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ToastDismiss } from "@/components/ui/sonner";
import { undoToastOptions } from "@/lib/undo-toast";
import { checkLinks, clearTags, saveItem } from "@/app/app/actions";
import { addWithAi, getAiStatus, smartSearch, tagOrphans, tagPending } from "@/app/app/ai-actions";
import { announceAiResult } from "@/lib/ai-notice";
import { normalizeUrl } from "@/lib/url";
import { captureAction } from "@/lib/analytics";

import { WorkspaceMessages } from "@/components/workspace-messages";

import { ChevronLeft, ChevronRight, CloudAlert, LayoutGrid, Network, RotateCcw, Search, Trash2 } from "lucide-react";
import { ItemGrid } from "@/components/item-grid";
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
import { AiUsageInfo } from "@/components/ai-usage-info";
import { SHARED_DAILY_CALLS } from "@/lib/ai-usage";
import type { GraphApi, GraphCamera } from "@/components/graph-canvas";
import { searchItems, type GraphItem } from "@/lib/graph";
import {localSearch} from "@/lib/local-search";
import { graphView } from "@/lib/graph-view";
import { readQueued, acknowledgeAdd } from "@/lib/pending-adds";
import { mergePopular, toPopular, type PopularSeed } from "@/lib/popular";

const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });
const GraphCanvas = dynamic(() => import("@/components/graph-canvas"), { ssr: false, loading: () => <WorkspaceLoader /> }); // canvas + d3 need the browser; first open only, so no delay

type Library = { existingTags: string[]; rootColors: [string, string][]; itemCount: number; items?: GraphItem[]; links?: { source: string; target: string }[]; sharedUrl?: string };

type WorkspaceProps = { accountId?: string; email: string; name?: string; avatarUrl?: string; profileAvatar?: string; interests?: string[]; signOutAction?: () => Promise<void>; library?: Library | Promise<Library>; identity?: AccountIdentity };
export function Workspace(props:WorkspaceProps) {
  return <TabSync account={props.accountId}><OfflineSync key={props.accountId} account={props.accountId} snapshot={props.library}>{props.accountId && <OperationSync/>}<WorkspaceBody {...props}/></OfflineSync></TabSync>;
}
function WorkspaceBody({ accountId, email, name, avatarUrl, profileAvatar, interests, signOutAction, library: given, identity }: WorkspaceProps) {
  const {deleteItems,setFavorite}=useResourceActions();
  const edits=usePendingEdits();
  const startup = useContext(WorkspaceStartup);
  const finishStartup = startup?.finish;
  // The library can arrive after the shell (D-234): tabs and profile first, the canvas loader until it's here.
  // A refresh hands over a new promise; the previous library stays on screen meanwhile.
  const streamed = given && "then" in given ? given : null;
  const [arrived, setArrived] = useState<Library>();
  const library = streamed ? arrived : (given as Library | undefined);
  const [panel, setPanel] = useTabState<WorkspacePanel>("panel",library?.sharedUrl ? "add" : null);
  const openedShared = useRef(false);
  useEffect(() => {
    streamed?.then((next) => {
      setArrived(next);
      if (next.sharedUrl && !openedShared.current) setPanel("add"); // a shared link opens Add once
      openedShared.current = true;
    });
  }, [streamed,setPanel]);
  const [query, setQuery] = useTabState("search-draft","");
  const [dismissedSearch, setDismissedSearch] = useState<string | null>(null);
  const [submittedQuery, setSubmittedQuery] = useTabState("submitted-query","");
  const searchVersion = useRef(0);
  const [searchHeight, setSearchHeight] = useState(58);
  const [captureBusy, setCaptureBusy] = useState(false);
  const [keepAura, setKeepAura] = useState(false);
  const [popularBusy, setPopularBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [tagView, setTagView] = useTabState("source","your-tags");
  const [backgroundMotion, setBackgroundMotion] = useTabState("background-motion",true);
  const [graph, setGraph] = useState<GraphApi | null>(null);
  const [camera,setCamera]=useTabState<GraphCamera|null>(`${tagView}:camera`,null);
  const [focusId, setFocusId] = useState<string | null>(null); // a link to fly to once it's on the graph
  const [popular, setPopular] = useState<(ReturnType<typeof toPopular> & { seed: PopularSeed[] }) | null>(null);
  const router = useRouter();
  useEffect(() => {
    // Loaded on first visit to Popular, so it stays out of the /app bundle.
    let active = true;
    if (tagView === "popular" && !popular) void Promise.all([
      import("@/supabase/seed/collectui.json"),
      fetch("/api/popular", { cache: "no-store", signal: AbortSignal.timeout(5000) }).then(async response => {
        if (!response.ok) return [];
        const body: { resources?: PopularSeed[] } = await response.json();
        return Array.isArray(body.resources) ? body.resources : [];
      }).catch(() => []),
    ]).then(([{ default: curated }, published]) => {
      const seed = mergePopular(curated, published);
      if (active) setPopular({ ...toPopular(seed), seed });
    });
    return () => { active = false; };
  }, [tagView, popular]);
  const [pendingDeletes, setPendingDeletes] = useState(() => new Set<string>());
  const deletions = useRef(new Map<string, () => boolean>());
  useEffect(() => {
    const pending = deletions.current;
    return () => { for (const [id, cancel] of pending) { cancel(); toast.dismiss("delete-" + id); } };
  }, []);
  const optimistic=useMemo(()=>edits.length?overlayEdits(library?.items??[],library?.links??[],edits):{items:library?.items??[],links:library?.links??[]},[library?.items,library?.links,edits]);
  const items=useMemo(()=>library?.items?optimistic.items.filter(item=>!pendingDeletes.has(item.id)):undefined,[library?.items,optimistic.items,pendingDeletes]);
  const popularItems = useMemo(() => {
    if (!popular) return [];
    const favorites = new Map(items?.map(item => [normalizeUrl(new URL(item.url)), item.favorite]));
    return popular.items.map(item => ({ ...item, favorite: favorites.get(normalizeUrl(new URL(item.url))) ?? false }));
  }, [popular, items]);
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
  const [mirroredView,setMirroredView]=useTabState("filters",view);
  const lastView=useRef(JSON.stringify(view));
  useEffect(()=>{
    const serialized=JSON.stringify(view);
    if(serialized!==lastView.current){lastView.current=serialized;setMirroredView(view);}
  },[view,setMirroredView]);
  useEffect(()=>{
    const serialized=JSON.stringify(mirroredView);
    if(serialized!==lastView.current){lastView.current=serialized;void setView(mirroredView);}
  },[mirroredView,setView]);
  const counts = useMemo(() => ({ favorites: (items ?? []).filter((i) => i.favorite).length, dead: (items ?? []).filter((i) => i.health === "dead").length, untagged: (items ?? []).filter((i) => !i.tags.length).length }), [items]);

  // Draft edits leave the last submitted results intact; sending uses AI when available.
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
    window.addEventListener("pandora:ai-status", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", offline);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("pandora:ai-status", refresh); window.removeEventListener("online", refresh); window.removeEventListener("offline", offline); window.removeEventListener("focus", refresh); };
  }, [panel]);
  const [smart, setSmart] = useTabState<{ query: string; ids: string[]; reading: string } | null>("search-results",null);
  const [asking, setAsking] = useTabState("search-asking",false);
  const searchOperation=useWorkspaceOperation("search");
  const addOperation=useWorkspaceOperation("add");
  const updateQuery = (value: string) => {
    setQuery(value);
    setDismissedSearch(null);
    if (!value.trim()) {
      searchVersion.current++;
      setSubmittedQuery("");
      setSmart(null);

    }
  };
  const submitSearch = async () => {
    const q = query.trim();
    if (!q || asking) return;
    captureAction("search_submitted");
    const version = ++searchVersion.current;
    setSubmittedQuery(q);
    setResultCursor(null);
    setSmart(null);
    setDismissedSearch(null);
    const local=localSearch(searched??[],q);
    if(local){setSmart({query:q,ids:local,reading:"Found without AI."});return;}
    if (!aiReady || tagView !== "your-tags") return;
    const operationId=searchOperation.begin();
    if(!operationId)return;
    setAsking(true);
    try {
      const res = await smartSearch(q,operationId);
      if(searchOperation.wasStopped(operationId) || ("cancelled" in res && res.cancelled))return;
      if (version !== searchVersion.current) return;
      announceAiResult(res);
      if ("error" in res) toast.error(res.error);
      else setSmart({ query: q, ids: res.ids, reading: res.reading });
    } catch {
      if (version === searchVersion.current) toast.error("Search couldn't complete. Try again.");
    } finally {
      searchOperation.finish(operationId);
      setAsking(false);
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

  const [resultCursor, setResultCursor] = useTabState<{ key: string; id: string } | null>("search-cursor",null);
  const resultKey = JSON.stringify([tagView, submittedQuery, view.show]);
  const resultIds = useMemo(() => {
    if (!query.trim() || query.trim() !== submittedQuery || asking) return [];
    const matches = tagView === "your-tags" ? lit : found;
    return (searched ?? []).filter((item) => matches?.has(item.id)).map((item) => item.id);
  }, [query, submittedQuery, asking, tagView, lit, found, searched]);
  const resultIndex = Math.max(0, resultCursor?.key === resultKey ? resultIds.indexOf(resultCursor.id) : 0);
  const resultId = resultIds[resultIndex] ?? null;
  // Search results can be read as a card grid over the graph; layout=grid shows nothing different without results.
  const gridResults = view.layout === "grid" && tagView === "your-tags" && resultIds.length > 0;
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
        announceAiResult(res);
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
          ...undoToastOptions(),
          action: {
            label: "Undo",
            onClick: async () => {
              const undo = await clearTags(ids);
              if ("error" in undo) return void toast.error(undo.error);
              toast.success("Tags removed again");
              refreshWorkspace(router);
            },
          },
        });
        refreshWorkspace(router);
        setPanel(null);
        reviewAdded(ids);
      } else if (!tried.length) {
        // The server is the truth: links counted here may already have been tagged in the background.
        refreshWorkspace(router);
        toast.info(counts.untagged ? "Those links are already tagged. Showing the latest." : "Nothing to tag: every link has tags.");
      }
    }
  };
  const removeDead = async () => {
    const ids = (items ?? []).filter((i) => i.health === "dead").map((i) => i.id);
    const res = await deleteItems(ids);
    if ("error" in res) return void toast.error(res.error);
    toast.info(`Removed ${res.deleted} dead link${res.deleted === 1 ? "" : "s"}`);
    setView({ show: "all" });
    refreshWorkspace(router);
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
          refreshWorkspace(router);
        } catch {
          showAgain();
          toast.error("Couldn't delete. The link is back; try again.");
        } finally { toast.dismiss("delete-" + item.id); }
      })();
    });
    deletions.current.set(item.id, cancel);
    toast.info("Deleted “" + item.title + "”", { icon: <Trash2 aria-hidden className="size-4" />, id: "delete-" + item.id, ...undoToastOptions(DELETE_UNDO_MS, true), action: { label: "Undo", onClick: () => {
      if (!cancel()) return;
      deletions.current.delete(item.id);
      showAgain();
      toast.success("Link restored", { icon: <RotateCcw aria-hidden className="size-4" /> });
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
        const queued = readQueued(accountId);
        try {
          for (const url of queued) {
            try {
              const res = await addWithAi([url], { orphanIfAiDown: true });
              if("cancelled" in res && res.cancelled)break;
              announceAiResult(res);
              if ("added" in res) { saved += res.added.length; if(res.added.length || res.skipped.some(skipped=>skipped.duplicateId))acknowledgeAdd(url,accountId); else break; }
              else if ("aiError" in res) { const manual=await saveItem({url,tags:[]}); if("id" in manual || ("duplicateId" in manual && manual.duplicateId)){acknowledgeAdd(url,accountId);saved++;}else break; } // no AI connected: an orphan you tag yourself
              else break; // A busy Add must not discard the offline queue.
            } catch {
              // Unacknowledged entries remain durable for the next reconnect.
              break;
            }
          }
          for (let round = 0; round < 10; round++) {
            const res = await tagPending();
            announceAiResult(res);
            tagged += res.tagged;
            if (!res.tagged || !res.remaining) break;
          }
        } catch {
          return; // the server is unreachable; try again on the next "online"
        }
        if (saved) {
          captureAction("link_saved", saved);
          toast.success(`${saved} link${saved === 1 ? "" : "s"} you added offline ${saved === 1 ? "is" : "are"} saved`);
        }
        if (tagged) toast.info(`Your AI tagged ${tagged} link${tagged === 1 ? "" : "s"} that were waiting`);
        // Show new tags now; the dead-link check below can take a while, and stale counts mislead "Tag all".
        if (saved || tagged) refreshWorkspace(router);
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
        if (dead) toast.info(`${dead} link${dead === 1 ? " looks" : "s look"} dead`, { action: { label: "Review", onClick: () => void setView({ show: "dead" }) } });
        if (checked) refreshWorkspace(router);
      } finally {
        syncing = false;
        setSyncBusy(false);
      }
    };
    void sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [accountId,router, setView]);
  const addFromPopular = async (item: GraphItem, favorite?: boolean) => {
    const seed = popular?.seed.find((s) => s.url === item.url);
    if (!seed) return false;
    const operationId=addOperation.begin();
    if(!operationId){toast.info("Another Add is running. Wait for it to finish.");return false;}
    setPopularBusy(true);
    try {
      const res = await saveItem({ ...seed, note: item.note ?? undefined, source: "popular", operationId });
      if (!("id" in res) && !res.duplicateId) { toast.error(res.error); return false; }
      const id = "id" in res ? res.id : res.duplicateId!;
      if ("id" in res) captureAction("link_saved", 1);
      if (favorite !== undefined) {
        const result = await setFavorite(id, favorite);
        if ("error" in result) { toast.error(result.error); refreshWorkspace(router); return false; }
      }
      toast.success("id" in res ? `Added “${item.title}” to your library` : "Already in your library", { action: { label: "Show", onClick: () => showMine(id) } });
      refreshWorkspace(router);
      return true;
    } catch {
      toast.error("Couldn’t save this reference. Try again."); return false;
    } finally {
      addOperation.finish(operationId);
      setPopularBusy(false);
    }
  };
  // Any graph with nodes on screen (yours, or Popular) gets the flat canvas: no full-screen mesh behind nodes (D-120).
  const populated = Boolean(library?.itemCount) || (tagView === "popular" && !!popular) || !library; // flat canvas behind the loader too
  const busy = captureBusy || popularBusy || syncBusy || asking || !!searchOperation.operation || !!addOperation.operation || tagging || (tagView === "popular" && !popular);
  useEffect(() => {
    // Keep the mesh through the existing fade, then release its WebGL context while idle.
    const timer = setTimeout(() => setKeepAura(busy), busy ? 0 : 900);
    return () => clearTimeout(timer);
  }, [busy]);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const toastDock = useRef<HTMLDivElement>(null);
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
  useEffect(() => {
    const shell = toastDock.current;
    if (!shell) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      const inset = parseFloat(getComputedStyle(shell.parentElement!).paddingBottom);
      root.style.setProperty("--workspace-toast-offset", `${shell.offsetHeight + inset + 12}px`);
    });
    observer.observe(shell);
    return () => { observer.disconnect(); root.style.removeProperty("--workspace-toast-offset"); };
  }, [empty]);
  const showAiOffline = !empty && !panel && aiReady === false && !aiNoticeDismissed;
  const aiOfflineToast = useRef<string | number | undefined>(undefined);
  useEffect(() => {
    if (!showAiOffline) { if (aiOfflineToast.current !== undefined) toast.dismiss(aiOfflineToast.current); return; }
    aiOfflineToast.current = toast.warning("AI offline. Search still works.", {
      duration: Infinity, icon: <CloudAlert aria-hidden className="size-4" />,
      action: <>
        <button type="button" data-button onClick={() => { returnFocus.current = searchInput.current; setPanel("settings"); }}>Settings</button>
        <ToastDismiss label="Dismiss AI offline notice" onClick={() => { setAiState(state => ({ ...state, dismissed: true })); requestAnimationFrame(() => searchInput.current?.focus()); }} />
      </>,
    });
  }, [showAiOffline, setPanel]);
  const showNoResults = !empty && !panel && !busy && !!query.trim() && query.trim() === submittedQuery && dismissedSearch !== query && (tagView === "your-tags" ? lit : found)?.size === 0;
  const noResultsToast = useRef<string | number | undefined>(undefined);
  useEffect(() => {
    if (noResultsToast.current !== undefined) toast.dismiss(noResultsToast.current);
    if (!showNoResults) return;
    noResultsToast.current = toast.info("No results found.", {
      duration: Infinity, icon: <Search aria-hidden className="size-4" />,
      action: <ToastDismiss label="Dismiss no results notice" onClick={() => { setDismissedSearch(query); requestAnimationFrame(() => searchInput.current?.focus()); }} />,
    });
  }, [showNoResults, query]);
  useEffect(() => () => { if (aiOfflineToast.current !== undefined) toast.dismiss(aiOfflineToast.current); if (noResultsToast.current !== undefined) toast.dismiss(noResultsToast.current); }, []);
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
  const panels = (<WorkspacePanels panel={panel} onClose={() => setPanel(null)} email={email} name={name} profileAvatar={profileAvatar} interests={interests} identity={identity} onReturnFocus={() => { if (returnFocus.current?.isConnected) returnFocus.current.focus(); else searchInput.current?.focus(); }} anchorRef={dock}
        view={view} onViewChange={setView} counts={counts} onTagUntagged={aiReady ? tagUntagged : undefined} tagging={tagging} onRemoveDead={removeDead} onManageTags={tagView === "your-tags" && library?.existingTags.length ? () => { setPanel(null); setManagingTags(true); } : undefined} />);
  return (
    <div data-populated={populated} data-loading={busy} data-background-motion={backgroundMotion} className="workspace relative isolate flex h-full min-h-96 flex-col overflow-hidden bg-canvas">
      {!populated && <div aria-hidden="true" className="workspace-aura workspace-empty-aura pointer-events-none absolute -z-10"><WorkspaceMesh animated={backgroundMotion} /></div>}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 p-4 sm:p-6 [&>*]:pointer-events-auto">
        <TagViewTabs value={tagView} hintPopular={empty && !!library} onValueChange={(value) => { searchVersion.current++; setAsking(false); setSmart(null); setTagView(value); }} />
        <ProfileMenu key={email} backgroundMotion={backgroundMotion} onBackgroundMotionChange={setBackgroundMotion} busy={busy} email={email} name={name} avatarUrl={avatarUrl} signOutAction={signOutAction} onPanel={(next) => { returnFocus.current = profileTrigger.current; setPanel(next); }} triggerRef={profileTrigger} />
      </header>
      {(tagView === "popular" && !popular) || (tagView === "your-tags" && !library) ? (
        <section aria-label="Graph canvas" className="relative flex-1">
          {/* Your tags is the first thing you see: no delay. A switch to Popular shows it only past 400 ms. */}
          <WorkspaceLoader key={tagView} delay={tagView === "popular" ? 400 : 0} label={tagView === "popular" ? "Loading Popular" : undefined} />
        </section>
      ) : tagView === "popular" && popular ? (
        <section aria-label="Popular graph" className="relative isolate flex-1">
          <GraphCanvas key="popular" items={popularItems} rootColors={popular.rootColors} query={submittedQuery} matches={found} focusId={resultId} onApi={setGraph} camera={camera} onCameraChange={setCamera} onAdd={addFromPopular} />
        </section>
      ) : tagView === "your-tags" && items?.length ? (
        <section aria-label="Graph canvas" className="relative isolate flex-1">
          <GraphCanvas onReady={finishStartup} key="mine" camera={camera} onCameraChange={setCamera} items={items} links={optimistic.links} rootColors={library!.rootColors} existingTags={library!.existingTags} query={submittedQuery} onApi={setGraph} focusId={focusId ?? resultId} onFocused={() => setFocusId(null)} review={review} onReview={reviewTo} onDelete={deleteNode} matches={lit} display={view} />
          {gridResults && <div className="absolute inset-0 z-30 overflow-y-auto overscroll-contain bg-canvas px-4 pb-40 pt-24 sm:px-6">
            <ItemGrid items={resultIds.flatMap((id) => items.filter((i) => i.id === id))} rootColors={library!.rootColors} existingTags={library!.existingTags} onDelete={deleteNode} />
          </div>}
        </section>
      ) : (
      <section aria-label="Graph canvas" className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-gutter:stable] scroll-pt-28 px-4 pb-8 pt-28 sm:px-6">
        <div className="mx-auto my-auto w-full max-w-2xl text-center">
          <h1 className="text-3xl sm:text-4xl">What inspired you?</h1>
          <div className="mt-10 text-left">
            <AddDialog accountId={accountId} {...addProps} persistent open onOpenChange={(open) => !open && setPanel(null)} />
          </div>
          <section aria-labelledby="empty-ai-title" className="mt-8 space-y-4 pb-4 text-left">
            <h2 id="empty-ai-title" className="flex items-center gap-2 text-sm"><span aria-hidden className="brand-icon size-5 shrink-0" /><span>AI is included · {SHARED_DAILY_CALLS} free uses daily.</span></h2>
            <AiUsageInfo compact />
          </section>
        </div>
      </section>
      )}
      {/* The empty canvas has one action, Add, and it's already centre stage: no dock (D-140). */}
      {!empty && <div className="absolute inset-x-0 bottom-0 z-10 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
        <div ref={toastDock} className="workspace-dock-shell relative isolate mx-auto w-full" data-mode="composer">
        {populated && <DockAura active={busy || keepAura} animated={backgroundMotion} height={!panel ? searchHeight : undefined} />}
        {/* D-121: Add turns the dock into a pill; the dock's buttons come back when it closes. */}
        <AddDialog
          {...addProps}
          open={panel === "add"}
          // Closing the pill brings the dock back; focus returns to where you were (Add new, usually).
          onOpenChange={(open) => (open ? openPanel("add") : (setPanel(null), requestAnimationFrame(() => returnFocus.current?.focus())))}
        />
        {accountId && library && <WorkspaceMessages key={accountId} account={accountId} count={items?.length ?? 0} blocked={busy || !!panel || !!query.trim() || !!review || managingTags || shortcutsOpen || !graph || !!startup?.loading || tagView !== "your-tags" || !!edits.length || !!pendingDeletes.size} />}
        {asking && <p role="status" className="sr-only">Your AI is reading it…</p>}
        <div hidden={panel === "add"}>
          <SearchComposer value={query} onChange={updateQuery} onSubmit={() => void submitSearch()} pending={asking || !!searchOperation.operation} onStop={()=>void searchOperation.stop()} stopping={searchOperation.operation?.status==="cancel_requested"}
            onAdd={() => openPanel("add")} onFilters={() => openPanel(panel === "filters" ? null : "filters")} filtersOpen={panel === "filters"}
            onFit={() => graph?.fit()} canFit={!!graph} inputRef={searchInput} dockRef={dock} onHeight={setSearchHeight}>
          {resultIds.length > 0 && <div role="group" aria-label="Search result navigation" className="flex shrink-0 items-center gap-0.5">
            <Button variant="ghost" size="icon" className="size-8" type="button" aria-label="Previous search result" title="Go back" tooltipDelay={1000} disabled={resultIndex === 0} onClick={() => navigateResult(resultIndex - 1)}><ChevronLeft aria-hidden /></Button>
            <span role="status" aria-label="Search result position" className="min-w-10 text-center font-mono text-xs tabular-nums">{resultIndex + 1} / {resultIds.length}</span>
            <Button variant="ghost" size="icon" className="size-8" type="button" aria-label="Next search result" disabled={resultIndex === resultIds.length - 1} onClick={() => navigateResult(resultIndex + 1)}><ChevronRight aria-hidden /></Button>
            {tagView === "your-tags" && <Button variant="ghost" size="icon" className="size-8" type="button" aria-label={gridResults ? "Show results on the graph" : "Show results as a grid"} title={gridResults ? "Graph" : "Grid"} tooltipDelay={1000} aria-pressed={gridResults} onClick={() => void setView({ layout: gridResults ? "graph" : "grid" })}>{gridResults ? <Network aria-hidden /> : <LayoutGrid aria-hidden />}</Button>}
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
