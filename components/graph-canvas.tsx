"use client";

import { ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import ForceGraph2D, { type ForceGraphMethods, type NodeObject } from "react-force-graph-2d";
import { setItemTags } from "@/app/app/actions";
import { LinkThumb, thumbSrc } from "@/components/link-thumb";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { buildGraph, neighbours, searchItems, type GraphItem, type GraphNode } from "@/lib/graph";
import { tagColor } from "@/lib/tags";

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
export default function GraphCanvas({ items, rootColors, existingTags = [], query, onApi }: { items: GraphItem[]; rootColors: [string, string][]; existingTags?: string[]; query: string; onApi?: (api: GraphApi | null) => void }) {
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
    const graph = buildGraph(items, roots);
    for (const n of graph.nodes) Object.assign(n, positions.get(n.id));
    return graph;
  }, [items, roots, positions]);
  const adjacent = useMemo(() => neighbours(data.links), [data]);
  const matches = useMemo(() => searchItems(items, query), [items, query]);

  // Paint reads these refs; changing them only needs a repaint, not a React render of the canvas.
  const focus = useRef<Set<string> | null>(null);
  const matchRef = useRef(matches);
  const images = useRef(new Map<string, HTMLImageElement>());
  const font = useRef("sans-serif");
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches); // client-only component
  const fitted = useRef(false);
  const [minZoom, setMinZoom] = useState(0.3); // until the layout settles; then graph-relative (below)
  const pendingFit = useRef(false);
  const follow = useRef<string | null>(null); // a just-tagged link: centre on it once it settles into its cluster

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
      (g.d3Force("charge") as unknown as { strength: (n: number) => void } | undefined)?.strength(-150);
      (g.d3Force("link") as unknown as { distance: (fn: (l: { kind: string }) => number) => void } | undefined)?.distance((l) => (l.kind === "tree" ? 48 : 30));
      g.d3Force("pull", centrePull(0.02, 0.12) as never);
      setArmed(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [ready]);

  useEffect(() => {
    if (!pendingFit.current) return;
    pendingFit.current = false;
    fitRef.current();
  }, [minZoom]);

  const setFocus = (node: Node | null) => {
    focus.current = node ? new Set([String(node.id), ...(adjacent.get(String(node.id)) ?? [])]) : null;
    redraw();
  };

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

  const paint = (node: Node, ctx: CanvasRenderingContext2D, scale: number) => {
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
      ctx.strokeStyle = node.color;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 1.5);
      ctx.stroke();
      label(ctx, node.label, x, y + h / 2 + 2, scale, clamp((scale - 2) / 0.6) * (dimmed ? DIM : 1));
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = node.color;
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
          warmupTicks={reduced ? 300 : 140}
          cooldownTicks={reduced ? 0 : 90}
          minZoom={minZoom}
          maxZoom={MAX_ZOOM}
          onEngineStop={() => {
            if (!armed || !fg.current) return;
            for (const n of data.nodes as Node[]) if (n.x !== undefined && n.y !== undefined) positions.set(n.id, { x: n.x, y: n.y });
            // Zoom-out floor = half the zoom that fits everything, so any library size can still be fitted
            // but never shrunk to a speck. Recomputed whenever the layout settles (new links, drags).
            const fit = fitScale();
            const floor = fit ? Math.min(fit / 2, 1) : minZoom;
            const followed = follow.current && (data.nodes as Node[]).find((n) => n.id === follow.current);
            if (followed) fg.current.centerAt(followed.x, followed.y, reduced ? 0 : 600);
            follow.current = null;
            if (fitted.current) return setMinZoom(floor); // fit once; later drags shouldn't move the camera
            fitted.current = true;
            // The first fit must wait for the new floor to apply, or a big graph's fit is clamped by the old one.
            if (floor === minZoom) return fitTo();
            pendingFit.current = true;
            setMinZoom(floor);
          }}
          onNodeHover={(node) => {
            if (box.current) box.current.style.cursor = node ? "pointer" : "";
            if (!pinned.current) setFocus(node);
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
          onRenderFramePost={() => {
            if (!card.current || !active || !fg.current) return;
            const p = fg.current.graph2ScreenCoords(active.x ?? 0, active.y ?? 0);
            card.current.style.transform = `translate(${Math.round(p.x + 14)}px, ${Math.round(p.y - 20)}px)`;
          }}
        />
      )}

      {item && (
        <div
          ref={card}
          role="dialog"
          aria-label={item.title}
          className="pointer-events-auto absolute top-0 left-0 z-20 w-60 space-y-2 rounded-xl border bg-popover p-2 shadow-lg"
          onPointerEnter={() => window.clearTimeout(hideTimer.current)}
          onFocus={() => (pinned.current = true)} // typing in the card shouldn't let it vanish
          onPointerLeave={() => showCard(null)}
        >
          <LinkThumb path={item.thumb} host={item.host} />
          <div className="space-y-1 px-1">
            <p className="line-clamp-2 text-sm leading-snug">{item.title}</p>
            <p className="text-xs text-muted-foreground">{item.host}</p>
          </div>
          {item.tags.length === 0 && (
            <OrphanTagger
              key={item.id}
              itemId={item.id}
              existing={existingTags}
              roots={roots}
              onSaved={() => {
                follow.current = item.id;
                pinned.current = false;
                setFocus(null);
                setActive(null);
              }}
            />
          )}
          {item.tags.length > 0 && (
            <ul aria-label="Tags" className="flex flex-wrap gap-1 px-1">
              {item.tags.map((t) => (
                <li key={t} className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[11px]">
                  <span aria-hidden className="size-1.5 rounded-full" style={{ background: tagColor(t, roots) }} />
                  {t}
                </li>
              ))}
            </ul>
          )}
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex h-8 items-center justify-center gap-1.5 rounded-lg bg-foreground text-sm text-background shadow-inset">
            Open <ExternalLink aria-hidden className="size-3.5" />
          </a>
        </div>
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
  );
}

/** Tag an orphan link from its card so it joins the tree (orphans have no edges to follow). */
function OrphanTagger({ itemId, existing, roots, onSaved }: { itemId: string; existing: string[]; roots: Map<string, string>; onSaved: () => void }) {
  const router = useRouter();
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const save = () =>
    startSaving(async () => {
      const res = await setItemTags(itemId, tags);
      if ("error" in res) return setError(res.error);
      onSaved();
      router.refresh();
    });
  return (
    <div className="space-y-2 px-1">
      <label htmlFor="tags" className="block text-xs text-muted-foreground">
        Not connected yet. Add tags to link it into your graph.
      </label>
      <TagInput value={tags} onChange={setTags} existing={existing} rootColors={roots} />
      {error && <p role="alert" className="text-xs text-destructive">✕ {error}</p>}
      <Button size="sm" className="w-full" disabled={!tags.length || saving} onClick={save}>
        {saving ? "Saving…" : "Save tags"}
      </Button>
    </div>
  );
}
