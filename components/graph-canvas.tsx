"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import ForceGraph2D, { type ForceGraphMethods, type NodeObject } from "react-force-graph-2d";
import { ReferenceCard, DemoReferenceCard } from "@/components/reference-card";
import { LinkThumb } from "@/components/link-thumb";
import { thumbSrc } from "@/lib/thumb-src";
import { Button } from "@/components/ui/button";
import { buildGraph, neighbours, searchItems, tagNodeId, type GraphItem, type GraphNode } from "@/lib/graph";
import type { GraphView } from "@/lib/graph-view";
import { rootColor, tagAncestors } from "@/lib/tags";
import { asciiThumbSrc, thumbnailPalette } from "@/lib/ascii";
import { asciiCanvas } from "@/lib/ascii-canvas";
import { cardPosition, type Rect } from "@/lib/card-position";
import { clusterPull } from "@/lib/graph-forces";
import { WorkspaceLoader } from "@/components/workspace-loader";
import { constrainGraphCenter, constrainGraphDrag } from "@/lib/graph-camera";

type Node = NodeObject<GraphNode>;
export type GraphApi = { fit: () => void };
export type GraphCamera={x:number;y:number;k:number};

/** From this many links, the first layout runs hidden behind a status line instead of visibly untangling (D-159). */
const LARGE_GRAPH = 300;
/** A card image baked once at a fixed size, cropped like object-fit: cover, with rounded corners. */
function bake(img: HTMLImageElement | HTMLVideoElement) {
  const width = img instanceof HTMLVideoElement ? img.videoWidth : img.naturalWidth;
  const height = img instanceof HTMLVideoElement ? img.videoHeight : img.naturalHeight;
  const card = document.createElement("canvas");
  card.width = CARD_PX[0];
  card.height = CARD_PX[1];
  const ctx = card.getContext("2d")!;
  ctx.beginPath();
  ctx.roundRect(0, 0, card.width, card.height, card.width * (1.5 / 22));
  ctx.clip();
  const s = Math.max(card.width / width, card.height / height);
  ctx.drawImage(img, (card.width - width * s) / 2, (card.height - height * s) / 2, width * s, height * s);
  return card;
}
const CARD_PX = [330, 210] as const; // shortcut: one bake size (~0.28 MB each); past ~7.5× zoom on 2× screens cards soften slightly, bake per zoom band if that shows
const THUMB_ZOOM = 2.4; // Q-09: below this, items are dots; above, thumbnails (D-22)
const DIM = 0.14;
const FADE = 0.06; // search: everything unrelated to the results recedes further than a hover dim (D-150)
const SEARCH_ZOOM = 3.4; // a lone result is shown with its thumbnail and some context, not filling the screen
const MAX_ZOOM = 12; // thumbnails (640px) stay sharp; titles stay readable
// Screen px the fitted graph keeps clear of: header (brand, profile) on top, the dock below (D-39).
const SAFE = { top: 96, bottom: 172, side: 64 };
const HIT_PX = 14; // minimum on-screen hover radius, however far out you zoom
const CHANGE_MS = 300; // added cards fade in and removed cards fade out over this long (D-426)
const CARD_LEAVE_MS = 140; // matches [data-leaving] in reference-card.css
const ZOOM_OUT_ROOM = 0.7; // at most zoomed out, the whole graph still fills 70% of the clear area
const TAP_PX = 24; // finger-sized reach for a tap on touch screens (D-166)

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const EMPTY = { nodes: [], links: [] };

/** Obsidian-style force graph of items + tag tree (FR-18, FR-18a, FR-19, FR-21 search). */
export default function GraphCanvas({
  items,
  rootColors,
  existingTags = [],
  query,
  onApi,
  onReady,
  camera,
  onCameraChange,
  focusId,
  focusOverview = false,
  initialZoom,
  settleBeforeReveal = false,
  loadingFallback,
  padding = SAFE,
  onFocused,
  links,
  review,
  onReview,
  onDelete,
  matches: matchesProp,
  display,
  readOnly = false,
  demoCards = false,
  wheelZoom = true,
  gestures = true,
}: {
  items: GraphItem[];
  rootColors: [string, string][];
  existingTags?: string[];
  query: string;
  /** Public demonstrations can inspect references without editing saved tags. */
  readOnly?: boolean;
  demoCards?: boolean;
  wheelZoom?: boolean;
  /** Embedded scenes let wheel and touch gestures scroll the surrounding page. */
  gestures?: boolean;
  onApi?: (api: GraphApi | null) => void;
  onReady?: () => void;
  camera?:GraphCamera|null;
  onCameraChange?:(camera:GraphCamera)=>void;
  /** Fly to this item and open its card once it's on the graph (e.g. just saved). */
  focusId?: string | null;
  /** Keep surrounding groups in view when opening a walkthrough card. */
  focusOverview?: boolean;
  /** Decorative walkthroughs can begin at thumbnail scale. */
  initialZoom?: number;
  /** Hide embedded demos until both the layout and initial camera fit are complete. */
  settleBeforeReveal?: boolean;
  loadingFallback?: ReactNode;
  /** Clearance for the controls surrounding this particular graph. */
  padding?: typeof SAFE;
  onFocused?: () => void;
  /** Manual links between items, e.g. a website and its components (D-100). */
  links?: { source: string; target: string }[];
  /** Links just added in bulk: their cards show "3 / 20" with previous/next (D-104). */
  review?: { ids: string[]; index: number } | null;
  onReview?: (index: number) => void;
  onDelete?: (item: GraphItem) => void;
  /** Ids to keep lit, computed by the workspace (smart search, Dead / Untagged views); defaults to fuzzy search on `query`. */
  matches?: Set<string> | null;
  /** Filters panel settings (D-109): visibility, forces, colour groups. */
  display?: Pick<GraphView, "tags" | "orphans" | "manual" | "arrows" | "repel" | "distance" | "pull" | "groups">;
}) {
  const fg = useRef<ForceGraphMethods<Node> | undefined>(undefined);
  const userCamera=useRef(false);
  const [nodeDrag,setNodeDrag]=useState(false);
  useEffect(()=>{
    const media=matchMedia("(hover: hover) and (pointer: fine)");
    const update=()=>setNodeDrag(media.matches);
    update();media.addEventListener("change",update);
    return()=>media.removeEventListener("change",update);
  },[]);
  const box = useRef<HTMLDivElement>(null);
  const palette = useRef({ canvas: "transparent", text: "currentColor" });
  useEffect(() => {
    if (!box.current) return;
    const style = getComputedStyle(box.current);
    palette.current = { canvas: style.getPropertyValue("--color-canvas-graph").trim(), text: style.getPropertyValue("--color-ink").trim() };
    if (fg.current) fg.current.zoom(fg.current.zoom(), 0);
  }, []);
  const card = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [active, setActive] = useState<Node | null>(null); // hovered or pinned item with a card
  const [shown, setShown] = useState<Node | null>(null); // the active card, kept briefly while it shrinks away
  if (active && shown !== active) setShown(active);
  useEffect(() => {
    if (active || !shown) return;
    const timer = setTimeout(() => setShown(null), CARD_LEAVE_MS);
    return () => clearTimeout(timer);
  }, [active, shown]);
  const previewSize = useRef<{ node: Node | null; width: number; height: number; dirty: boolean }>({ node: null, width: 0, height: 0, dirty: true });
  const positionPreview = useCallback(() => {
    const element = card.current, canvas = box.current, graph = fg.current;
    if (!element || !canvas || !graph || !active) return;
    const frame = canvas.getBoundingClientRect(), viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0, top = viewport?.offsetTop ?? 0;
    const bounds = { left: Math.max(12, left - frame.left + 12), top: Math.max(12, top - frame.top + 12), right: Math.min(frame.width - 12, left + (viewport?.width ?? innerWidth) - frame.left - 12), bottom: Math.min(frame.height - 12, top + (viewport?.height ?? innerHeight) - frame.top - 12) };
    if (bounds.right <= bounds.left || bounds.bottom <= bounds.top) return;
    const obstacles: Rect[] = [];
    document.querySelectorAll<HTMLElement>(".workspace-top-tabs, .workspace-profile, .workspace-dock-shell, .workspace-notice, .workspace-tool-panel, .landing-demo-dock, .landing-demo-tools, .landing-header, [data-sonner-toast]").forEach(control => {
      if (control.contains(element) || element.contains(control) || !control.getClientRects().length || getComputedStyle(control).visibility === "hidden") return;
      const r = control.getBoundingClientRect();
      if (r.right > frame.left && r.left < frame.right && r.bottom > frame.top && r.top < frame.bottom) obstacles.push({ left: r.left - frame.left, top: r.top - frame.top, right: r.right - frame.left, bottom: r.bottom - frame.top });
    });
    const anchor = graph.graph2ScreenCoords(active.x ?? 0, active.y ?? 0);
    element.style.maxWidth = `${Math.floor(bounds.right - bounds.left)}px`;
    const width = element.offsetWidth;
    if (previewSize.current.dirty || previewSize.current.node !== active || previewSize.current.width !== width) {
      // Measure without the previous card's clamp or scrollbar affecting the new thumbnail's aspect ratio.
      element.style.maxHeight = "none";
      previewSize.current = { node: active, width, height: element.offsetHeight + 1, dirty: false };
    }
    const placement = cardPosition(anchor, width, previewSize.current.height, bounds, obstacles);
    element.style.maxHeight = placement.height + "px";
    element.style.overflowY = placement.height < previewSize.current.height ? "auto" : "hidden";
    element.style.transform = `translate(${placement.x}px, ${placement.y}px)`;
    // The CSS scale applies outside this transform, so the card grows from (and back into) its node (D-439).
    element.style.transformOrigin = `${anchor.x}px ${anchor.y}px`;
  }, [active]);
  useLayoutEffect(positionPreview, [positionPreview]); // placed before its first paint
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(positionPreview); };
    const resize = new ResizeObserver(update);
    if (box.current) resize.observe(box.current);
    if (card.current) resize.observe(card.current);
    const changes = new MutationObserver(records => {
      if (records.some(record => record.type === "childList" && card.current?.contains(record.target))) previewSize.current.dirty = true;
      if (records.some(record => record.type === "childList" || record.target instanceof Element && record.target.closest("[data-sonner-toaster]"))) update();
    });
    changes.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "data-state"] });
    addEventListener("scroll", update, true);
    addEventListener("resize", update);
    visualViewport?.addEventListener("resize", update);
    visualViewport?.addEventListener("scroll", update);
    update();
    return () => { cancelAnimationFrame(frame); resize.disconnect(); changes.disconnect(); removeEventListener("scroll", update, true); removeEventListener("resize", update); visualViewport?.removeEventListener("resize", update); visualViewport?.removeEventListener("scroll", update); };
  }, [active, positionPreview]);
  const [zoomPreview, setZoomPreview] = useState<GraphItem | null>(null);
  const pinned = useRef(false);
  const hideTimer = useRef<number | undefined>(undefined);
  const roots = useMemo(() => new Map(rootColors), [rootColors]);
  const [reducedMotion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches); // client-only component
  // Last settled positions, so re-tagging a link after a refresh doesn't reshuffle the whole layout.
  const [positions] = useState(() => new Map<string, { x: number; y: number }>());
  // D-426: the simulation's live nodes, plus cards fading in (born) and removed cards fading out (gone).
  // A time of Infinity means "not shown yet"; the effect below stamps the real start once the frame commits.
  const [motion] = useState(() => ({ nodes: new Map<string, Node>(), born: new Map<string, number>(), gone: [] as { node: Node; at: number }[] }));
  const data = useMemo(() => {
    const graph = buildGraph(items, roots, display?.manual === false ? [] : links, { showTags: display?.tags ?? true, showOrphans: display?.orphans ?? true });
    const live = motion.nodes, next = new Map(graph.nodes.map((n) => [n.id, n as Node]));
    const fresh: Node[] = [];
    // Carry each card's current position and speed, not the last settled snapshot, so an update mid-settle doesn't snap back.
    for (const n of next.values()) {
      const old = live.get(n.id) ?? positions.get(n.id);
      if (old) Object.assign(n, { x: old.x, y: old.y, vx: (old as Node).vx ?? 0, vy: (old as Node).vy ?? 0 });
      else fresh.push(n);
    }
    // New cards start on their tag (or a new tag on its parent) and grow out of the cluster instead of flying in from the centre.
    fresh.forEach((n, i) => {
      const parent = n.kind === "item" ? n.item?.tags[0] && tagNodeId(n.item.tags[0]) : n.path?.includes("/") && tagNodeId(n.path.slice(0, n.path.lastIndexOf("/")));
      const anchor = parent ? next.get(parent) : undefined;
      if (anchor?.x === undefined || anchor.y === undefined) return;
      n.x = anchor.x + Math.cos(i * 2.4) * 8;
      n.y = anchor.y + Math.sin(i * 2.4) * 8;
    });
    if (live.size && !reducedMotion) {
      for (const n of fresh) motion.born.set(n.id, Infinity);
      for (const [id, n] of live) if (!next.has(id) && n.x !== undefined) motion.gone.push({ node: n, at: Infinity });
    }
    motion.nodes = next;
    return graph;
  }, [items, roots, links, positions, motion, reducedMotion, display?.manual, display?.tags, display?.orphans]);
  useEffect(() => {
    const now = performance.now();
    for (const [id, at] of motion.born) if (at === Infinity) motion.born.set(id, now);
    for (const g of motion.gone) if (g.at === Infinity) g.at = now;
  }, [data, motion]);
  const adjacent = useMemo(() => neighbours(data.links), [data]);
  const fuzzy = useMemo(() => (matchesProp === undefined ? searchItems(items, query) : null), [items, query, matchesProp]);
  const matches = matchesProp === undefined ? fuzzy : matchesProp;
  // Colour groups (D-109): items matching a group's query take its colour; the first matching group wins.
  const groupKey = display?.groups.join("|") ?? "";
  const groupColors = useMemo(() => {
    const map = new Map<string, string>();
    groupKey.split("|").filter(Boolean).forEach((q, i) => searchItems(items, q)?.forEach((id) => map.has(id) || map.set(id, rootColor(i + 2))));
    return map;
  }, [items, groupKey]);
  const groupRef = useRef(groupColors);

  // Paint reads these refs; changing them only needs a repaint, not a React render of the canvas.
  const focus = useRef<Set<string> | null>(null);
  const matchRef = useRef(matches);
  const images = useRef(new Map<string, { path: string | null; image: HTMLImageElement; fallback: HTMLCanvasElement; preview?: { src: string; card: HTMLCanvasElement }; baked?: { from: HTMLImageElement; card: HTMLCanvasElement } }>());
  const font = useRef("sans-serif");
  const reduced = reducedMotion;
  const fitted = useRef(false);
  const cameraTouched = useRef(false);
  const cameraBounds = useRef<{ x: number[]; y: number[] } | null>(null);
  const correctingCamera = useRef(false);
  const [minZoom, setMinZoom] = useState(0.3); // until the layout settles; then graph-relative (below)
  const pendingFit = useRef(false);
  // A just-tagged or just-saved link: centre on it once it settles into its cluster; `open` also zooms in and pins its card.
  const follow = useRef<{ id: string; open: boolean } | null>(null);

  // force-graph sleeps once the layout settles; re-applying the current zoom marks a redraw.
  const redraw = () => fg.current && fg.current.zoom(fg.current.zoom(), 0);

  /** Zoom that fits the (filtered) nodes inside the area clear of header and dock, or null if nothing to fit. */
  const fitScale = (filter?: (n: Node) => boolean) => {
    const b = fg.current?.getGraphBbox(filter);
    if (!b) return null;
    const k = Math.min((size.w - 2 * padding.side) / Math.max(b.x[1] - b.x[0], 1), (size.h - padding.top - padding.bottom) / Math.max(b.y[1] - b.y[0], 1));
    return Number.isFinite(k) && k > 0 ? Math.min(k, MAX_ZOOM) : null;
  };

  /** Like zoomToFit, but centres in the usable area so nothing hides under the header or dock. */
  const fitTo = (filter?: (n: Node) => boolean, maxZoom = MAX_ZOOM, zoom?: number) => {
    const g = fg.current;
    const fitK = fitScale(filter);
    const k = fitK && Math.min(zoom ?? fitK, maxZoom);
    const b = g?.getGraphBbox(filter);
    if (!g || !k || !b) return;
    const ms = reduced || (settleBeforeReveal && !settled) ? 0 : 500;
    g.zoom(k, ms);
    // Shift so the graph's centre lands in the middle of the usable area, not the middle of the screen.
    g.centerAt((b.x[0] + b.x[1]) / 2, (b.y[0] + b.y[1]) / 2 + (padding.bottom - padding.top) / 2 / k, ms);
  };

  // Effects call the latest fitTo via this ref, so Reset view's API object stays stable across renders.
  const fitRef = useRef(fitTo);
  useEffect(() => {
    fitRef.current = fitTo;
  });


  useEffect(() => {
    font.current = getComputedStyle(document.body).fontFamily;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  // What a search keeps lit (D-150): the matching links plus every tag node on their paths; the rest fades.
  const related = useMemo(() => {
    if (!matches) return null;
    const keep = new Set(matches);
    for (const i of items) if (matches.has(i.id)) for (const t of i.tags) for (const a of tagAncestors(t)) keep.add(tagNodeId(a));
    return keep;
  }, [matches, items]);
  const relatedRef = useRef(related);

  useEffect(() => {
    matchRef.current = matches;
    relatedRef.current = related;
    redraw();
  }, [matches, related]);

  // When a search settles, fly to its results; clearing it flies back to everything. Keyed on which links match, so a
  // refresh that rebuilds the same set doesn't move the camera. No results: stay put (the panel says so).
  const matchKey = matches ? [...matches].sort().join("|") : null;
  const lastKey = useRef(matchKey);
  useEffect(() => {
    if (lastKey.current === matchKey) return;
    lastKey.current = matchKey;
    if (!fitted.current) return; // the first layout fit comes first
    const m = matchRef.current;
    if (m && !m.size) return;
    fitRef.current(m ? (n) => m.has(String(n.id)) : undefined, m ? SEARCH_ZOOM : MAX_ZOOM);
  }, [matchKey]);

  useEffect(() => {
    // Fit the search matches when there are any (D-39); no matches or no search fits everything.
    const fit = () => {
      userCamera.current=true;
      const m = matchRef.current;
      fitRef.current(m?.size ? (n) => m.has(String(n.id)) : undefined);
    };
    onApi?.({ fit });
    return () => onApi?.(null);
  }, [onApi, reduced]);

  // Obsidian-like spacing. Forces must exist before the first data arrives so the invisible warm-up
  // ticks already use them; one frame after mount, configure them and then hand over the data.
  const ready = size.w > 0;
  const [armed, setArmed] = useState(false);
  // Big libraries: keep the canvas hidden until the first layout settles, then fade it in (D-159).
  const [settled, setSettled] = useState(!settleBeforeReveal && items.length < LARGE_GRAPH);
  useEffect(() => {
    if (!armed || settled) return;
    const t = window.setTimeout(() => setSettled(true), 6000); // never stuck behind the status line
    return () => clearTimeout(t);
  }, [armed, settled]);
  useEffect(() => {
    if (!ready) return;
    const frame = requestAnimationFrame(() => {
      const g = fg.current;
      if (!g) return;
      applyForces(g);
      setArmed(true);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once; later slider changes go through the effect below
  }, [ready]);

  const repel = display?.repel ?? 150;
  const distance = display?.distance ?? 48;
  const pull = display?.pull ?? 0.02;
  function applyForces(g: ForceGraphMethods<Node>) {
    (g.d3Force("charge") as unknown as { strength: (n: number) => void } | undefined)?.strength(-repel);
    (g.d3Force("link") as unknown as { distance: (fn: (l: { kind: string }) => number) => void } | undefined)?.distance((l) => (l.kind === "tree" ? distance : distance * 0.625));
    g.d3Force("pull", clusterPull(pull, Math.max(16, distance * 0.5), display?.tags ?? true) as never);
  }
  // Forces sliders (D-109): re-apply and let the layout settle again.
  useEffect(() => {
    const g = fg.current;
    if (!armed || !g) return;
    applyForces(g);
    g.d3ReheatSimulation();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- applyForces reads these values
  }, [repel, distance, pull, armed, display?.tags]);

  useEffect(() => {
    groupRef.current = groupColors;
    redraw();
  }, [groupColors]);

  // Esc closes a pinned card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !pinned.current) return;
      pinned.current = false;
      setFocus(null);
      setActive(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!pendingFit.current) return;
    pendingFit.current = false;
    if (cameraTouched.current) return;
    fitRef.current(undefined, MAX_ZOOM, initialZoom);
    setSettled(true);
  }, [minZoom, initialZoom]);

  const setFocus = (node: Node | null) => {
    focus.current = node ? new Set([String(node.id), ...(adjacent.get(String(node.id)) ?? [])]) : null;
    redraw();
  };

  const goTo = (node: Node, open: boolean) => {
    const g = fg.current;
    if (!g) return;
    const ms = reduced ? 0 : 600;
    if (focusOverview) fitTo(undefined, 1.4);
    else g.centerAt(node.x, node.y, ms);
    if (!open) return;
    if (!focusOverview) g.zoom(Math.max(g.zoom(), THUMB_ZOOM + 0.4), ms);
    pinned.current = true;
    setFocus(focusOverview ? null : node);
    setActive(node);
  };

  const handledFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!focusId) { handledFocus.current = null; return; }
    if (!armed || handledFocus.current === focusId) return;
    const node = (data.nodes as Node[]).find((n) => n.id === focusId);
    if (!node) return; // not in the refreshed library yet; runs again when it arrives
    handledFocus.current = focusId;
    // A node with a settled position can be reached now; a new one first has to find its place.
    if (positions.has(focusId)) requestAnimationFrame(() => goTo(node, true)); // after this commit, not inside it
    else follow.current = { id: focusId, open: true };
    onFocused?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per requested focus
  }, [focusId, data, armed]);

  const showCard = (node: Node | null) => {
    window.clearTimeout(hideTimer.current);
    if (node?.kind === "item") return setActive(node);
    if (!pinned.current) hideTimer.current = window.setTimeout(() => setActive(null), 180);
  };

  // Thumbnails load only when needed: a hovered card, or nodes zoomed in on screen (D-158).
  const thumb = (item: GraphItem) => {
    let entry = images.current.get(item.id);
    if (!entry || entry.path !== item.thumb) {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => redraw();
      const fallback = asciiCanvas(item.id, item.thumb, CARD_PX[0], CARD_PX[1]);
      if (item.thumb) {
        image.src = thumbSrc(item.thumb);
      }
      entry = { path: item.thumb, image, fallback };
      images.current.set(item.id, entry);
      if (item.thumb && !thumbnailPalette(item.thumb)) {
        const captured = entry;
        void fetch(asciiThumbSrc(item.thumb)).then(res => res.ok ? res.json() : null).then(value => {
          if (images.current.get(item.id) !== captured || !value || !/^#[0-9a-f]{6}$/i.test(value.background) || !/^#[0-9a-f]{6}$/i.test(value.foreground)) return;
          captured.fallback = asciiCanvas(item.id, item.thumb, CARD_PX[0], CARD_PX[1], value); redraw();
        }).catch(() => {});
      }
    }
    if (entry.preview && entry.preview.src === item.preview) return entry.preview.card;
    const img = entry.image;
    if (!img.complete || !img.naturalWidth) return entry.fallback;
    if (entry.baked?.from !== img) entry.baked = { from: img, card: bake(img) };
    return entry.baked.card;
  };

  const cachePreview = (item: GraphItem, image: HTMLImageElement | HTMLVideoElement) => {
    thumb(item);
    const entry = images.current.get(item.id)!;
    if (item.preview) entry.preview = { src: item.preview, card: bake(image) };
    redraw();
  };


  // Visible graph area for this frame (set in onRenderFramePre); nodes outside it skip painting (D-145).
  const view = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  const paint = (node: Node, ctx: CanvasRenderingContext2D, scale: number, fade = 1) => {
    const v = view.current, nx = node.x ?? 0, ny = node.y ?? 0, pad = 40 / scale; // room for labels and thumbnails
    if (v && (nx < v.x0 - pad || nx > v.x1 + pad || ny < v.y0 - pad || ny > v.y1 + pad)) return;
    const id = String(node.id);
    const faded = relatedRef.current && !relatedRef.current.has(id);
    const dimmed = faded || (focus.current && !focus.current.has(id));
    const born = motion.born.get(id);
    const appear = born === undefined ? 1 : clamp((performance.now() - born) / CHANGE_MS);
    if (born !== undefined && appear >= 1) motion.born.delete(id);
    const alpha = (faded ? FADE : dimmed ? DIM : 1) * appear * fade;
    ctx.globalAlpha = alpha;
    const x = node.x ?? 0, y = node.y ?? 0;

    if (node.kind === "tag") {
      const r = 3 + Math.sqrt(node.degree) * 1.1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = palette.current.canvas;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = node.color;
      ctx.stroke();
      label(ctx, node.label, x, y + r + 2, scale, (focusOverview ? 0.8 : clamp((scale - 0.55) / 0.4)) * alpha, true);
      return;
    }

    const color = groupRef.current.get(id) ?? node.color;
    const img = scale >= THUMB_ZOOM && node.item ? thumb(node.item) : null;
    if (img) {
      const w = 22, h = 14;
      ctx.drawImage(img, x - w / 2, y - h / 2, w, h); // already cropped and rounded
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 1.5);
      ctx.stroke();
      label(ctx, node.label, x, y + h / 2 + 2, scale, clamp((scale - 2) / 0.6) * alpha);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      label(ctx, node.label, x, y + 5, scale, clamp((scale - 2) / 0.6) * alpha);
    }
  };

  const label = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, scale: number, alpha: number, strong = false) => {
    if (alpha <= 0) return;
    const px = (strong ? 12 : 11) / scale; // constant on-screen size
    ctx.globalAlpha = alpha * (strong ? 0.9 : 0.66);
    ctx.font = `${strong ? 600 : 400} ${px}px ${font.current}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = palette.current.text;
    ctx.fillText(text.length > 32 ? `${text.slice(0, 31)}…` : text, x, y);
    ctx.globalAlpha = 1;
  };

  // A click or tap on a link pins its card; on a tag it highlights the branch; on empty canvas it clears both.
  function select(node: Node | null) {
    pinned.current = node?.kind === "item";
    setFocus(node);
    setActive(node?.kind === "item" ? node : null);
  }
  // Hover and click are hit-tested here from node positions (D-226), not by the graph library: it reads colours back
  // from a hidden canvas repainted at most every 800 ms, which Brave's anti-fingerprinting scrambles and which is slow
  // at 2-3x pixel density, so hovers and clicks went missing in real browsers. Touch gets a finger's reach (D-166).
  const nodeAt = (clientX: number, clientY: number, reach: number) => {
    const g = fg.current, rect = box.current?.getBoundingClientRect();
    if (!g || !rect) return null;
    const px = clientX - rect.left, py = clientY - rect.top, k = g.zoom();
    let best: Node | null = null, bestD = Infinity;
    for (const n of data.nodes as Node[]) {
      if (relatedRef.current && !relatedRef.current.has(String(n.id))) continue; // faded by a search: not reachable
      const p = g.graph2ScreenCoords(n.x ?? 0, n.y ?? 0);
      let d: number;
      if (n.kind === "item" && k >= THUMB_ZOOM) {
        // The thumbnail plus its title, as painted.
        const dx = Math.max(0, Math.abs(p.x - px) - 11 * k), dy = Math.max(0, py - p.y - 7 * k - 16, p.y - 7 * k - py);
        d = Math.hypot(dx, dy) - 2;
      } else {
        const r = n.kind === "tag" ? 3 + Math.sqrt(n.degree) * 1.1 + 2 : 6;
        d = Math.hypot(p.x - px, p.y - py) - Math.max(r * k, HIT_PX) - (n.kind === "item" ? 2 : 0); // links win ties over their tags
      }
      if (d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return bestD <= reach ? best : null;
  };

  const hovered = useRef<Node | null>(null);
  const hover = (node: Node | null) => {
    if (box.current) box.current.style.cursor = node ? "pointer" : "";
    if (node === hovered.current) return;
    hovered.current = node;
    // A pinned card stays put: passing over another node on the way to its buttons must not swap it (a Delete hit the wrong link).
    if (pinned.current) return;
    setFocus(node);
    showCard(node);
  };
  const press = useRef<{ x: number; y: number; t: number } | null>(null);
  const blockPreviewClick = useRef(false);
  const moveFrame = useRef(0);
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !(e.target instanceof HTMLCanvasElement)) return;
    const { clientX, clientY, buttons } = e;
    cancelAnimationFrame(moveFrame.current);
    moveFrame.current = requestAnimationFrame(() => hover(buttons ? null : nodeAt(clientX, clientY, 0))); // no hover while panning or dragging
  };
  const onPointerDown = (e: React.PointerEvent) => {
    // Let the tag popover consume the first outside press before selecting/dismissing a graph card.
    if (e.target instanceof HTMLCanvasElement && card.current?.querySelector('[data-tag-dropdown-open="true"]')) {
      press.current = null;
      return;
    }
    if (e.button === 0 && e.target instanceof HTMLCanvasElement) {cameraTouched.current = true;userCamera.current=true;}
    press.current = e.button === 0 && e.target instanceof HTMLCanvasElement ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const start = press.current, touch = e.pointerType !== "mouse";
    press.current = null;
    // A pan or a node drag isn't a click. Touch is also time-limited: a long press is not a tap.
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > (touch ? 10 : 5) || (touch && e.timeStamp - start.t > 500)) return;
    const node = nodeAt(e.clientX, e.clientY, touch ? TAP_PX - HIT_PX : 0);
    // The preview can appear under this gesture's synthetic click; a fresh press on the card clears it.
    blockPreviewClick.current = node?.kind === "item";
    select(node);
  };

  const Card = demoCards ? DemoReferenceCard : ReferenceCard;
  const item = shown?.item;
  const reviewAt = item && review ? review.ids.indexOf(item.id) : -1;

  useEffect(()=>{
    if(!camera || !fg.current || !Number.isFinite(camera.x) || !Number.isFinite(camera.y) || !Number.isFinite(camera.k) || camera.k<=0)return;
    userCamera.current=false;
    cameraTouched.current=true;
    fg.current.zoom(camera.k,0);
    fg.current.centerAt(camera.x,camera.y,0);
  },[camera,size.w,size.h,armed]);

  return (
    <>
    {!settled && (loadingFallback ?? <WorkspaceLoader label={`Arranging ${items.length.toLocaleString()} links`} />)}
    <div ref={box} data-scroll-through={!gestures || undefined} onWheelCapture={event => { if (wheelZoom && event.target instanceof HTMLCanvasElement) {cameraTouched.current = true;userCamera.current=true;} }} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerMove={onPointerMove} onPointerLeave={() => hover(null)} className={`absolute inset-0 ${settleBeforeReveal ? "" : "transition-opacity duration-500 motion-reduce:transition-none"} ${settled ? "opacity-100" : "opacity-0"}`}>
      {size.w > 0 && (
        <ForceGraph2D<GraphNode>
          ref={fg}
          width={size.w}
          height={size.h}
          graphData={armed ? data : EMPTY}
          enableZoomInteraction={gestures && wheelZoom}
          enablePanInteraction={gestures}
          enableNodeDrag={gestures && nodeDrag}
          onNodeDrag={node => {
            const g = fg.current;
            if (!g) return;
            const k = g.zoom(), thumbnail = node.kind === "item" && k >= THUMB_ZOOM;
            const xPad = thumbnail ? 13 * k : 16, yPad = thumbnail ? 9 * k + 16 : 24;
            const p = constrainGraphDrag(g.graph2ScreenCoords(node.x ?? 0, node.y ?? 0), { left: padding.side + xPad, top: padding.top + yPad, right: size.w - padding.side - xPad, bottom: size.h - padding.bottom - yPad });
            const world = g.screen2GraphCoords(p.x, p.y);
            node.x = node.fx = world.x;
            node.y = node.fy = world.y;
          }}
          onZoom={({ x, y, k }) => {
            if (!cameraBounds.current || !fg.current || correctingCamera.current) return;
            const offset = (padding.bottom - padding.top) / (2 * k);
            const center = constrainGraphCenter({ x, y: y - offset }, cameraBounds.current, size.w - 2 * padding.side, size.h - padding.top - padding.bottom, k, data.nodes as Node[]);
            // centerAt synchronously emits zoom again, including while the library is resizing.
            if (Math.abs(center.x - x) > 0.01 || Math.abs(center.y + offset - y) > 0.01) {
              correctingCamera.current = true;
              try { fg.current.centerAt(center.x, center.y + offset, 0); }
              finally { correctingCamera.current = false; }
            }
          }}
          onZoomEnd={({ x,y,k }) => {
            if(userCamera.current){userCamera.current=false;requestAnimationFrame(()=>onCameraChange?.({x,y,k}));}
            if (!readOnly || !fg.current) return;
            let nearest: GraphItem | null = null, distance = Infinity;
            if (k >= THUMB_ZOOM) for (const node of data.nodes as Node[]) {
              if (!node.item?.preview || images.current.get(node.item.id)?.preview?.src === node.item.preview || matches && !matches.has(node.item.id)) continue;
              const p = fg.current.graph2ScreenCoords(node.x ?? 0, node.y ?? 0);
              if (p.x < 24 || p.x > size.w - 24 || p.y < padding.top || p.y > size.h - padding.bottom) continue;
              const d = Math.hypot(p.x - size.w / 2, p.y - size.h / 2);
              if (d < distance) { distance = d; nearest = node.item; }
            }
            // The library can emit zoom-end during render when its bounds change.
            queueMicrotask(() => setZoomPreview(nearest));
          }}
          backgroundColor="transparent"
          nodeRelSize={4}
          nodeLabel={() => ""}
          nodeCanvasObject={paint}
          // The library's hidden hit canvas now only finds the node a drag starts on (D-226): skip links and off-screen nodes.
          linkPointerAreaPaint={() => {}}
          nodePointerAreaPaint={(node, color, ctx, scale) => {
            // Generous hit area: never smaller than HIT_PX on screen, and covering the whole thumbnail when shown.
            const x = node.x ?? 0, y = node.y ?? 0, min = HIT_PX / scale, v = view.current;
            if (v && (x < v.x0 || x > v.x1 || y < v.y0 || y > v.y1)) return;
            ctx.fillStyle = color;
            ctx.beginPath();
            if (node.kind === "item" && scale >= THUMB_ZOOM) ctx.rect(x - 13, y - 9, 26, 18 + 16 / scale); // thumb + its title
            else ctx.arc(x, y, Math.max(node.kind === "tag" ? 3 + Math.sqrt(node.degree) * 1.1 + 2 : 6, min), 0, Math.PI * 2);
            ctx.fill();
          }}
          linkColor={(l) => {
            const ends = [l.source, l.target].map((e) => String(typeof e === "object" ? e.id : e));
            if (relatedRef.current && !ends.every((e) => relatedRef.current!.has(e))) return `color-mix(in srgb, ${palette.current.text} 3%, transparent)`;
            const touched = focus.current && [l.source, l.target].every((e) => focus.current!.has(String(typeof e === "object" ? e.id : e)));
            return `color-mix(in srgb, ${palette.current.text} ${touched ? 55 : l.kind === "tree" ? 16 : 9}%, transparent)`;
          }}
          linkLineDash={(l) => (l.kind === "manual" ? [2, 2] : null)}
          linkWidth={(l) => (l.kind === "tree" ? 1 : 0.6)}
          linkDirectionalArrowLength={display?.arrows ? 3 : 0}
          linkDirectionalArrowRelPos={1}
          // Layout work grows with node count; budget the invisible warm-up to ~300 ms and settle big graphs faster (D-145).
          // After the first layout, updates skip the hidden warm-up so cards visibly move to their new places (D-426).
          warmupTicks={positions.size && !reduced ? 0 : Math.max(20, Math.round((reduced ? 300 : 140) * Math.min(1, 300 / data.nodes.length)))}
          cooldownTicks={reduced ? 0 : data.nodes.length > 800 ? 60 : 90}
          d3AlphaDecay={data.nodes.length > 800 ? 0.05 : 0.0228}
          minZoom={minZoom}
          maxZoom={MAX_ZOOM}
          onEngineStop={() => {
            if (!armed || !fg.current) return;
            cameraBounds.current = fg.current.getGraphBbox() ?? null;
            if (!settleBeforeReveal) setSettled(true);
            onReady?.();
            for (const n of data.nodes as Node[]) if (n.x !== undefined && n.y !== undefined) positions.set(n.id, { x: n.x, y: n.y });
            // Zoom-out floor (D-167): just past the zoom that fits everything, so you can always see the whole graph
            // but never shrink it into empty space. Recomputed whenever the layout settles (new links, drags).
            const fit = fitScale();
            const floor = fit ? fit * ZOOM_OUT_ROOM : minZoom;
            const want = follow.current;
            const followed = want && (data.nodes as Node[]).find((n) => n.id === want.id);
            if (followed) goTo(followed, want.open);
            follow.current = null;
            if (fitted.current || followed || cameraTouched.current) {
              fitted.current = true;
              setSettled(true);
              return setMinZoom(floor); // Never undo a user's camera movement while the first layout was settling.
            }
            fitted.current = true;
            // The first fit must wait for the new floor to apply, or a big graph's fit is clamped by the old one.
            if (floor === minZoom) {
              fitTo(undefined, MAX_ZOOM, initialZoom);
              setSettled(true);
              return;
            }
            pendingFit.current = true;
            setMinZoom(floor);
          }}
          showPointerCursor={false} // our own hover sets the cursor; the library's showed a pointer over empty canvas
          onRenderFramePre={() => {
            const g = fg.current;
            if (!g) return;
            const a = g.screen2GraphCoords(0, 0), b = g.screen2GraphCoords(size.w, size.h);
            view.current = { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
          }}
          onRenderFramePost={(ctx, scale) => {
            // Removed cards fade out where they were; they are no longer in the layout (D-426).
            if (motion.gone.length) {
              const now = performance.now();
              motion.gone = motion.gone.filter((g) => now - g.at < CHANGE_MS);
              for (const g of motion.gone) paint(g.node, ctx, scale, g.at === Infinity ? 1 : 1 - (now - g.at) / CHANGE_MS);
              ctx.globalAlpha = 1;
              if (motion.gone.length) redraw();
            }
            positionPreview();
          }}
        />
      )}

      {zoomPreview && !item && !images.current.get(zoomPreview.id)?.preview && (
        <div hidden data-zoom-preview={zoomPreview.id}>
          <LinkThumb key={zoomPreview.id} src={zoomPreview.preview} host={zoomPreview.host} seed={zoomPreview.id} onReady={image => cachePreview(zoomPreview, image)} />
        </div>
      )}
      {item && (
        <Card key={item.id} ref={card} item={item} roots={roots} floating editable={!readOnly} existingTags={existingTags}
          data-node-preview role="dialog" data-leaving={!active || undefined} inert={!active}
          onPointerDownCapture={() => { blockPreviewClick.current = false; }}
          onClickCapture={event => { if (blockPreviewClick.current && event.detail) { event.preventDefault(); event.stopPropagation(); } }}
          onPointerEnter={() => window.clearTimeout(hideTimer.current)}
          onFocus={() => (pinned.current = true)}
          onPointerLeave={() => showCard(null)}
          onReady={image => cachePreview(item, image)}
          headerActions={<>
            {review && reviewAt >= 0 && (
              <nav aria-label="Links you just added" className="flex shrink-0 items-center text-xs tabular-nums text-ink-muted">
                <Button variant="ghost" size="icon" className="size-7" aria-label="Previous added link" title="Go back" tooltipDelay={1000} disabled={reviewAt === 0} onClick={() => onReview?.(reviewAt - 1)}>
                  <ChevronLeft aria-hidden className="size-4" />
                </Button>
                <span aria-live="polite">
                  {reviewAt + 1}/{review.ids.length}
                </span>
                <Button variant="ghost" size="icon" className="size-7" aria-label="Next added link" disabled={reviewAt === review.ids.length - 1} onClick={() => onReview?.(reviewAt + 1)}>
                  <ChevronRight aria-hidden className="size-4" />
                </Button>
              </nav>
            )}
          </>}
          onSaved={() => { follow.current = { id: item.id, open: false }; pinned.current = false; setFocus(null); setActive(null); }}
          onDelete={onDelete ? () => { pinned.current = false; setFocus(null); setActive(null); onDelete(item); } : undefined}
        />
      )}

      {/* The canvas isn't navigable by screen readers; the same links as a list (AGENTS rule 5). */}
      <ul className="sr-only" aria-label="Saved inspirations">
        {items.filter((i) => !matches || matches.has(i.id)).map((i) => (
          <li key={i.id}>
            <a href={i.url} target="_blank" rel="noopener noreferrer">{i.title}</a> — {i.tags.join(", ") || "untagged"}
          </li>
        ))}
      </ul>
    </div>
    </>
  );
}
