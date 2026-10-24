"use client";

import { LandingAurora } from "./landing-aurora";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowUp, Maximize, RotateCcw } from "lucide-react";
import { searchItems, type GraphItem } from "@/lib/graph";
import type { GraphApi } from "@/components/graph-canvas";

const Graph = dynamic(() => import("@/components/graph-canvas"), { ssr: false, loading: () => <Poster /> });
const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });
const TRY = ["pricing", "motion", "onboarding"];
const TOUCH = "(any-pointer: coarse), (max-width: 899px)";
const touchLayout = () => matchMedia(TOUCH).matches;
const subscribeTouch = (change: () => void) => {
  const media = matchMedia(TOUCH);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
};

function Poster() {
  return <Image src="/product/landing-graph.png" alt="" fill priority sizes="(max-width: 1200px) 100vw, 1160px" className="landing-demo-poster" />;
}

class DemoBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Poster /> : this.props.children; }
}

/** The real Pandora graph and search over a public sample collection (the same one as /tokens). Read-only; nothing is saved. */
export function LandingDemo({ items, rootColors }: { items: GraphItem[]; rootColors: [string, string][] }) {
  const touch = useSyncExternalStore(subscribeTouch, touchLayout, () => true);
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<GraphApi | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<string | null>(null);
  const matches = useMemo(() => searchItems(items, query), [items, query]);
  const results = matches ? items.filter(item => matches.has(item.id)) : [];
  useEffect(() => {
    const observer = new IntersectionObserver(entries => { if (entries.at(-1)!.isIntersecting) { setReady(true); observer.disconnect(); } }, { rootMargin: "200px" });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const surface = canvas.current!;
    const wheel = (event: WheelEvent) => {
      if (touchLayout()) return;
      if (!(event.target as Element).closest("[data-node-preview]")) event.preventDefault();
    };
    surface.addEventListener("wheel", wheel, { passive: false });
    return () => surface.removeEventListener("wheel", wheel);
  }, []);
  const search = (value: string) => { setDraft(value); setQuery(value.trim()); setFocus(null); };

  return <div ref={box} className="landing-demo-wrap">
    <LandingAurora reflection />
    <div className="landing-demo">
      <div ref={canvas} className="landing-demo-canvas" role="group" aria-label={touch ? "Interactive sample graph. Tap nodes to inspect, swipe to scroll the page, or search below." : "Interactive sample graph. Scroll to zoom, drag nodes, or search below."}>
        {ready ? <DemoBoundary><Graph items={items} rootColors={rootColors} query={query} readOnly demoCards settleBeforeReveal loadingFallback={<Poster />} wheelZoom={!touch} gestures={!touch} focusId={focus} onApi={value => { api.current = value; }} /></DemoBoundary> : <Poster />}
      </div>
      <div className="landing-demo-tools">
        <button type="button" aria-label="Fit graph" onClick={() => api.current?.fit()}><Maximize aria-hidden className="size-4" /></button>
        <button type="button" aria-label="Reset demo" onClick={() => { search(""); api.current?.fit(); }}><RotateCcw aria-hidden className="size-4" /></button>
      </div>
      <div className="landing-demo-dock workspace" data-populated="true" data-loading={!!draft.trim()}>
        <p className="landing-demo-hint" role="status">
          {query ? <>{results.length} {results.length === 1 ? "match" : "matches"}{results.slice(0, 3).map(item => <button key={item.id} type="button" onClick={() => setFocus(item.id)}>{item.title}</button>)}</>
            : <>Try{TRY.map(term => <button key={term} type="button" onClick={() => search(term)}>{term}</button>)}</>}
        </p>
        <div className="landing-demo-search-wrap">
          <div aria-hidden className="workspace-aura pointer-events-none absolute -z-10">{draft.trim() && <WorkspaceMesh dock />}</div>
        <form className="landing-search workspace-composer" onSubmit={event => { event.preventDefault(); search(draft); }}>
          <label htmlFor="landing-search" className="sr-only">Search the sample collection</label>
          <input id="landing-search" value={draft} onChange={event => { setDraft(event.target.value); if (!event.target.value) setQuery(""); }} placeholder="Search, e.g. pricing" autoComplete="off" />
          <button type="submit" className="landing-orb" aria-label="Search"><ArrowUp aria-hidden className="size-4" /></button>
        </form>
        </div>

      </div>
    </div>
  </div>;
}
