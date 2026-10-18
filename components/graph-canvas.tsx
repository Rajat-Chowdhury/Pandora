"use client";

import { ChevronLeft, ChevronRight, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import ForceGraph2D, { type ForceGraphMethods, type NodeObject } from "react-force-graph-2d";
import { setItemTags } from "@/app/app/actions";
import { LinkThumb, thumbSrc } from "@/components/link-thumb";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { buildGraph, neighbours, searchItems, type GraphItem, type GraphNode } from "@/lib/graph";
import type { GraphView } from "@/lib/graph-view";
import { rootColor, tagColor } from "@/lib/tags";

type Node = NodeObject<GraphNode>;
export type GraphApi = { fit: () => void };

const THUMB_ZOOM = 2.4; // Q-09: below this, items are dots; above, thumbnails (D-22)
const DIM = 0.14;
const MAX_ZOOM = 8; // thumbnails (640px) stay sharp; titles stay readable
// Screen px the fitted graph keeps clear of: header (brand, profile) on top, the dock below (D-39).
const SAFE = { top: 84, bottom: 104, side: 32 };
const HIT_PX = 14; // minimum on-screen hover radius, however far out you zoom

/** Pulls nodes toward the centre; unconnected ones harder so orphans don't drift off-screen. */
function centrePull(linked: number, orphan: number) {
  let nodes: Node[] = [];
  const force = (alpha: number) => {
    for (const n of nodes) {
      const k = (n.degree ? linked : orphan) * alpha;
      n.vx = (n.vx ?? 0) - (n.x ?? 0) * k;
      n.vy = (n.vy ?? 0) - (n.y ?? 0) * k;
    }
  };
  force.initialize = (all: Node[]) => void (nodes = all);
  return force;
}
const BG = "#121211";
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const EMPTY = { nodes: [], links: [] };

/** Obsidian-style force graph of items + tag tree (FR-18, FR-18a, FR-19, FR-21 search). */
export default function GraphCanvas({
  items,
  rootColors,
  existingTags = [],
  query,
  onApi,
  focusId,
  onFocused,
  onAdd,
  links,
  review,
  onReview,
  onDelete,
  matches: matchesProp,
  display,
}: {
  items: GraphItem[];
  rootColors: [string, string][];
  existingTags?: string[];
  query: string;
  onApi?: (api: GraphApi | null) => void;
  /** Fly to this item and open its card once it's on the graph (e.g. just saved). */
  focusId?: string | null;
  onFocused?: () => void;
  /** Read-only graph (Popular, D-73): cards offer "Add to mine" instead of tag editing. */
  onAdd?: (item: GraphItem) => Promise<void>;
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
  const box = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [active, setActive] = useState<Node | null>(null); // hovered or pinned item with a card
  const pinned = useRef(false);
  const hideTimer = useRef<number | undefined>(undefined);
  const roots = useMemo(() => new Map(rootColors), [rootColors]);
  // Last settled positions, so re-tagging a link after a refresh doesn't reshuffle the whole layout.
  const [positions] = useState(() => new Map<string, { x: number; y: number }>());
  const data = useMemo(() => {
    const graph = buildGraph(items, roots, display?.manual === false ? [] : links, { showTags: display?.tags ?? true, showOrphans: display?.orphans ?? true });
    for (const n of graph.nodes) Object.assign(n, positions.get(n.id));
    return graph;
  }, [items, roots, links, positions, display?.manual, display?.tags, display?.orphans]);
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
  const images = useRef(new Map<string, HTMLImageElement>());
  const font = useRef("sans-serif");
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches); // client-only component
  const fitted = useRef(false);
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
    const k = Math.min((size.w - 2 * SAFE.side) / Math.max(b.x[1] - b.x[0], 1), (size.h - SAFE.top - SAFE.bottom) / Math.max(b.y[1] - b.y[0], 1));
    return Number.isFinite(k) && k > 0 ? Math.min(k, MAX_ZOOM) : null;
  };

  /** Like zoomToFit, but centres in the usable area so nothing hides under the header or dock. */
  const fitTo = (filter?: (n: Node) => boolean) => {
    const g = fg.current;
    const k = fitScale(filter);
    const b = g?.getGraphBbox(filter);
    if (!g || !k || !b) return;
    const ms = reduced ? 0 : 500;
    g.zoom(k, ms);
    // Shift so the graph's centre lands in the middle of the usable area, not the middle of the screen.
    g.centerAt((b.x[0] + b.x[1]) / 2, (b.y[0] + b.y[1]) / 2 + (SAFE.bottom - SAFE.top) / 2 / k, ms);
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

  useEffect(() => {
    matchRef.current = matches;
    redraw();
  }, [matches]);

  useEffect(() => {
    // Fit the search matches when there are any (D-39); no matches or no search fits everything.
    const fit = () => {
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
    g.d3Force("pull", centrePull(pull, Math.max(pull * 6, 0.02)) as never); // orphans pulled harder so they stay near
  }
  // Forces sliders (D-109): re-apply and let the layout settle again.
  useEffect(() => {
    const g = fg.current;
    if (!armed || !g) return;
    applyForces(g);
    g.d3ReheatSimulation();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- applyForces reads these values
  }, [repel, distance, pull, armed]);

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
    fitRef.current();
  }, [minZoom]);

  const setFocus = (node: Node | null) => {
    focus.current = node ? new Set([String(node.id), ...(adjacent.get(String(node.id)) ?? [])]) : null;
    redraw();
  };

  const goTo = (node: Node, open: boolean) => {
    const g = fg.current;
    if (!g) return;
    const ms = reduced ? 0 : 600;
    g.centerAt(node.x, node.y, ms);
    if (!open) return;
    g.zoom(Math.max(g.zoom(), THUMB_ZOOM + 0.4), ms);
    pinned.current = true;
    setFocus(node);
    setActive(node);
  };

  useEffect(() => {
    if (!focusId || !armed) return;
    const node = (data.nodes as Node[]).find((n) => n.id === focusId);
    if (!node) return; // not in the refreshed library yet; runs again when it arrives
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

  const thumb = (item: GraphItem) => {
    if (!item.thumb) return null;
    let img = images.current.get(item.id);
    if (!img) {
      img = new Image();
      img.crossOrigin = "anonymous"; // same-origin pixels later for the ASCII renderer (D-13)
      img.onload = () => redraw();
      img.src = thumbSrc(item.thumb);
      images.current.set(item.id, img);
    }
    return img.complete && img.naturalWidth ? img : null;
  };

  // Warm every thumbnail in idle time, a few at a time, so hover cards and zoomed nodes show images at once (D-142).
  useEffect(() => {
    const queue = items.filter((i) => i.thumb && !images.current.has(i.id));
    let timer = 0;
    const step = () => {
      queue.splice(0, 6).forEach(thumb);
      if (queue.length) timer = window.setTimeout(step, 80); // small batches keep the first frames smooth
    };
    timer = window.setTimeout(step, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- thumb only reads refs
  }, [items]);

  // Visible graph area for this frame (set in onRenderFramePre); nodes outside it skip painting (D-145).
  const view = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  const paint = (node: Node, ctx: CanvasRenderingContext2D, scale: number) => {
    const v = view.current, nx = node.x ?? 0, ny = node.y ?? 0, pad = 40 / scale; // room for labels and thumbnails
    if (v && (nx < v.x0 - pad || nx > v.x1 + pad || ny < v.y0 - pad || ny > v.y1 + pad)) return;
    const id = String(node.id);
    const dimmed = (focus.current && !focus.current.has(id)) || (matchRef.current && node.kind === "item" && !matchRef.current.has(id));
    ctx.globalAlpha = dimmed ? DIM : 1;
    const x = node.x ?? 0, y = node.y ?? 0;

    if (node.kind === "tag") {
      const r = 3 + Math.sqrt(node.degree) * 1.1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = BG;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = node.color;
      ctx.stroke();
      label(ctx, node.label, x, y + r + 2, scale, clamp((scale - 0.55) / 0.4) * (dimmed ? DIM : 1), true);
      return;
    }

    const color = groupRef.current.get(id) ?? node.color;
    const img = scale >= THUMB_ZOOM && node.item ? thumb(node.item) : null;
    if (img) {
      const w = 22, h = 14;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 1.5);
      ctx.clip();
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight); // object-fit: cover
      ctx.drawImage(img, x - (img.naturalWidth * s) / 2, y - (img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
      ctx.restore();
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 1.5);
      ctx.stroke();
      label(ctx, node.label, x, y + h / 2 + 2, scale, clamp((scale - 2) / 0.6) * (dimmed ? DIM : 1));
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      label(ctx, node.label, x, y + 5, scale, clamp((scale - 2) / 0.6) * (dimmed ? DIM : 1));
    }
  };

  const label = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, scale: number, alpha: number, strong = false) => {
    if (alpha <= 0) return;
    const px = (strong ? 12 : 11) / scale; // constant on-screen size
    ctx.globalAlpha = alpha;
    ctx.font = `${strong ? 600 : 400} ${px}px ${font.current}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = strong ? "rgb(247 244 237 / 0.9)" : "rgb(247 244 237 / 0.66)";
    ctx.fillText(text.length > 32 ? `${text.slice(0, 31)}…` : text, x, y);
    ctx.globalAlpha = 1;
  };

  const item = active?.item;
  const reviewAt = item && review ? review.ids.indexOf(item.id) : -1;

  return (
    <div ref={box} className="absolute inset-0">
      {size.w > 0 && (
        <ForceGraph2D<GraphNode>
          ref={fg}
          width={size.w}
          height={size.h}
          graphData={armed ? data : EMPTY}
          backgroundColor="rgba(0,0,0,0)"
          nodeRelSize={4}
          nodeLabel={() => ""}
          nodeCanvasObject={paint}
          nodePointerAreaPaint={(node, color, ctx, scale) => {
            // Generous hit area: never smaller than HIT_PX on screen, and covering the whole thumbnail when shown.
            const x = node.x ?? 0, y = node.y ?? 0, min = HIT_PX / scale;
            ctx.fillStyle = color;
            ctx.beginPath();
            if (node.kind === "item" && scale >= THUMB_ZOOM) ctx.rect(x - 13, y - 9, 26, 18 + 16 / scale); // thumb + its title
            else ctx.arc(x, y, Math.max(node.kind === "tag" ? 3 + Math.sqrt(node.degree) * 1.1 + 2 : 6, min), 0, Math.PI * 2);
            ctx.fill();
          }}
          linkColor={(l) => {
            const touched = focus.current && [l.source, l.target].every((e) => focus.current!.has(String(typeof e === "object" ? e.id : e)));
            return touched ? "rgb(247 244 237 / 0.55)" : l.kind === "tree" ? "rgb(247 244 237 / 0.16)" : "rgb(247 244 237 / 0.09)";
          }}
          linkLineDash={(l) => (l.kind === "manual" ? [2, 2] : null)}
          linkWidth={(l) => (l.kind === "tree" ? 1 : 0.6)}
          linkDirectionalArrowLength={display?.arrows ? 3 : 0}
          linkDirectionalArrowRelPos={1}
          // Layout work grows with node count; budget the invisible warm-up to ~300 ms and settle big graphs faster (D-145).
          warmupTicks={Math.max(20, Math.round((reduced ? 300 : 140) * Math.min(1, 300 / data.nodes.length)))}
          cooldownTicks={reduced ? 0 : data.nodes.length > 800 ? 60 : 90}
          d3AlphaDecay={data.nodes.length > 800 ? 0.05 : 0.0228}
          minZoom={minZoom}
          maxZoom={MAX_ZOOM}
          onEngineStop={() => {
            if (!armed || !fg.current) return;
            for (const n of data.nodes as Node[]) if (n.x !== undefined && n.y !== undefined) positions.set(n.id, { x: n.x, y: n.y });
            // Zoom-out floor = half the zoom that fits everything, so any library size can still be fitted
            // but never shrunk to a speck. Recomputed whenever the layout settles (new links, drags).
            const fit = fitScale();
            const floor = fit ? Math.min(fit / 2, 1) : minZoom;
            const want = follow.current;
            const followed = want && (data.nodes as Node[]).find((n) => n.id === want.id);
            if (followed) goTo(followed, want.open);
            follow.current = null;
            if (fitted.current || followed) return setMinZoom(floor); // fit once; later drags shouldn't move the camera
            fitted.current = true;
            // The first fit must wait for the new floor to apply, or a big graph's fit is clamped by the old one.
            if (floor === minZoom) return fitTo();
            pendingFit.current = true;
            setMinZoom(floor);
          }}
          onNodeHover={(node) => {
            if (box.current) box.current.style.cursor = node ? "pointer" : "";
            // A pinned card stays put: passing over another node on the way to its buttons must not swap it (a Delete hit the wrong link).
            if (pinned.current) return;
            setFocus(node);
            showCard(node);
          }}
          onNodeClick={(node) => {
            pinned.current = node.kind === "item";
            setFocus(node);
            setActive(node.kind === "item" ? node : null);
          }}
          onBackgroundClick={() => {
            pinned.current = false;
            setFocus(null);
            setActive(null);
          }}
          onRenderFramePre={() => {
            const g = fg.current;
            if (!g) return;
            const a = g.screen2GraphCoords(0, 0), b = g.screen2GraphCoords(size.w, size.h);
            view.current = { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
          }}
          onRenderFramePost={() => {
            if (!card.current || !active || !fg.current) return;
            const p = fg.current.graph2ScreenCoords(active.x ?? 0, active.y ?? 0);
            const x = Math.max(12, Math.min(p.x + 14, size.w - card.current.offsetWidth - 12));
            const y = Math.max(12, Math.min(p.y - 20, size.h - card.current.offsetHeight - 12));
            card.current.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
          }}
        />
      )}

      {item && (
        <div
          ref={card}
          data-node-preview role="dialog"
          aria-label={item.title}
          className="pointer-events-auto absolute top-0 left-0 z-20 flex max-h-[calc(100%-1.5rem)] w-72 max-w-[calc(100%-1.5rem)] flex-col gap-3 overflow-y-auto overscroll-contain rounded-xl border bg-popover p-3 shadow-lg *:shrink-0"
          onPointerEnter={() => window.clearTimeout(hideTimer.current)}
          onFocus={() => (pinned.current = true)} // typing in the card shouldn't let it vanish
          onPointerLeave={() => showCard(null)}
        >
          <LinkThumb path={item.thumb} host={item.host} />
          <div className="flex items-start gap-2 px-1">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="line-clamp-2 text-sm leading-snug">{item.title}</p>
              <p className="text-xs text-muted-foreground">{item.host}</p>
            </div>
            {review && reviewAt >= 0 && (
              <nav aria-label="Links you just added" className="flex shrink-0 items-center text-xs tabular-nums text-muted-foreground">
                <Button variant="ghost" size="icon" className="size-7" aria-label="Previous added link" disabled={reviewAt === 0} onClick={() => onReview?.(reviewAt - 1)}>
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
          </div>
          {onAdd ? (
            <>
              <TagList tags={item.tags} roots={roots} />
              <AddToMine onAdd={() => onAdd(item)} />
            </>
          ) : (
            <>
            {item.health === "dead" || item.health === "suspect" ? (
              <p className="px-1 text-xs text-destructive">
                {item.health === "dead" ? "This link looks dead: it wasn't found on two checks a day apart." : "This link didn't answer the last check. It's re-checked tomorrow."}
              </p>
            ) : null}
            <TagEditor
              key={item.id}
              itemId={item.id}
              current={item.tags}
              waiting={item.needsTag}
              existing={existingTags}
              roots={roots}
              onSaved={() => {
                follow.current = { id: item.id, open: false };
                pinned.current = false;
                setFocus(null);
                setActive(null);
              }}
            />
            </>
          )}
          <div data-card-actions className="flex gap-2">
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-foreground text-sm text-background shadow-inset">
              Open <ExternalLink aria-hidden className="size-3.5" />
            </a>
            {!onAdd && onDelete && <Button variant="ghost" size="icon" className="size-8" aria-label={"Delete “" + item.title + "”"} title="Delete" onClick={() => {
              pinned.current = false;
              setFocus(null);
              setActive(null);
              onDelete(item);
            }}><Trash2 aria-hidden className="size-4" /></Button>}
          </div>
        </div>
      )}

      {/* The canvas isn't navigable by screen readers; the same links as a list (AGENTS rule 5). */}
      <ul className="sr-only" aria-label={onAdd ? "Popular inspirations" : "Saved inspirations"}>
        {items.filter((i) => !matches || matches.has(i.id)).map((i) => (
          <li key={i.id}>
            <a href={i.url} target="_blank" rel="noopener noreferrer">{i.title}</a> — {i.tags.join(", ") || "untagged"}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TagList({ tags, roots }: { tags: string[]; roots: Map<string, string> }) {
  if (!tags.length) return null;
  return (
    <ul aria-label="Tags" className="flex flex-wrap gap-1 px-1">
      {tags.map((t) => (
        <li key={t} className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[11px]">
          <span aria-hidden className="size-1.5 rounded-full" style={{ background: tagColor(t, roots) }} />
          {t}
        </li>
      ))}
    </ul>
  );
}

/** Add or change a link's tags from its card. Orphans open straight into the editor, since tags are what link them in. */
function TagEditor({ itemId, current, waiting, existing, roots, onSaved }: { itemId: string; current: string[]; waiting?: boolean; existing: string[]; roots: Map<string, string>; onSaved: () => void }) {
  const router = useRouter();
  const [editing, setEditing] = useState(current.length === 0);
  const [tags, setTags] = useState(current);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const changed = tags.join() !== current.join();
  const save = () =>
    startSaving(async () => {
      const res = await setItemTags(itemId, tags);
      if ("error" in res) return setError(res.error);
      onSaved();
      router.refresh();
      // Quick undo: put the exact previous tags back (order included, so the colour returns too).
      toast.success(tags.length ? "Tags updated" : "Tags removed", {
        duration: 10_000,
        action: {
          label: "Undo",
          onClick: async () => {
            const undo = await setItemTags(itemId, current);
            if ("error" in undo) return void toast.error(undo.error);
            toast("Tags restored");
            router.refresh();
          },
        },
      });
    });
  if (!editing)
    return (
      <div className="space-y-2">
        <TagList tags={current} roots={roots} />
        <Button variant="ghost" size="sm" className="h-7 w-full text-xs" onClick={() => setEditing(true)}>
          Edit tags
        </Button>
      </div>
    );
  return (
    <div data-editing-tags className="space-y-2 px-1">
      <label htmlFor="tags" className="block text-xs text-muted-foreground">
        {current.length ? "Edit tags" : waiting ? "Your AI will tag this when it's back. Or tag it yourself now." : "Not connected yet. Add tags to link it into your graph."}
      </label>
      <TagInput value={tags} onChange={setTags} existing={existing} rootColors={roots} />
      {error && <p role="alert" className="text-xs text-destructive">✕ {error}</p>}
      <div className="flex gap-2">
        {current.length > 0 && (
          <Button variant="ghost" size="sm" className="flex-1" onClick={() => (setTags(current), setEditing(false), setError(""))}>
            Cancel
          </Button>
        )}
        <Button size="sm" className="flex-1" disabled={!changed || (!tags.length && !current.length) || saving} onClick={save}>
          {saving ? "Saving…" : "Save tags"}
        </Button>
      </div>
    </div>
  );
}

function AddToMine({ onAdd }: { onAdd: () => Promise<void> }) {
  const [adding, startAdding] = useTransition();
  return (
    <Button variant="outline" size="sm" className="w-full gap-1.5" disabled={adding} onClick={() => startAdding(onAdd)}>
      <Plus aria-hidden className="size-3.5" />
      {adding ? "Adding…" : "Add to mine"}
    </Button>
  );
}

