"use client";

import { LandingAurora } from "./landing-aurora";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Maximize, RotateCcw } from "lucide-react";
import { searchItems, type GraphItem } from "@/lib/graph";
import type { GraphApi } from "@/components/graph-canvas";

const Graph = dynamic(() => import("@/components/graph-canvas"), { ssr: false, loading: () => <Poster /> });
const TRY = ["pricing", "motion", "onboarding"];

function Poster() {
  return <Image src="/product/graph-overview.webp" alt="" fill priority sizes="(max-width: 1200px) 100vw, 1160px" className="landing-demo-poster" />;
}

class DemoBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Poster /> : this.props.children; }
}

/** The real Pandora graph and search over a public sample collection (the same one as /tokens). Read-only; nothing is saved. */
export function LandingDemo({ items, rootColors }: { items: GraphItem[]; rootColors: [string, string][] }) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<GraphApi | null>(null);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<string | null>(null);
  const matches = useMemo(() => searchItems(items, query), [items, query]);
  const results = matches ? items.filter(item => matches.has(item.id)) : [];
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setReady(true); observer.disconnect(); } }, { rootMargin: "200px" });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  const search = (value: string) => { setDraft(value); setQuery(value.trim()); setFocus(null); };

  return <div ref={box} className="landing-demo-wrap">
    <LandingAurora reflection />
    <div className="landing-device-camera" aria-hidden />
    <div className="landing-demo">
      <div className="landing-demo-canvas" role="group" aria-label="Interactive sample graph. Drag nodes, or search below.">
        {ready ? <DemoBoundary><Graph items={items} rootColors={rootColors} query={query} readOnly wheelZoom={false} focusId={focus} onApi={value => { api.current = value; }} /></DemoBoundary> : <Poster />}
      </div>
      <div className="landing-demo-tools">
        <button type="button" aria-label="Fit graph" onClick={() => api.current?.fit()}><Maximize aria-hidden className="size-4" /></button>
        <button type="button" aria-label="Reset demo" onClick={() => { search(""); api.current?.fit(); }}><RotateCcw aria-hidden className="size-4" /></button>
      </div>
      <div className="landing-demo-dock">
        <form className="landing-search" onSubmit={event => { event.preventDefault(); search(draft); }}>
          <label htmlFor="landing-search" className="sr-only">Search the sample collection</label>
          <input id="landing-search" value={draft} onChange={event => { setDraft(event.target.value); if (!event.target.value) setQuery(""); }} placeholder="Search, e.g. pricing" autoComplete="off" />
          <button type="submit" className="landing-orb" aria-label="Search"><ArrowUp aria-hidden className="size-4" /></button>
        </form>
        <p className="landing-demo-hint" role="status">
          {query ? <>{results.length} {results.length === 1 ? "match" : "matches"}{results.slice(0, 3).map(item => <button key={item.id} type="button" onClick={() => setFocus(item.id)}>{item.title}</button>)}</>
            : <>Try{TRY.map(term => <button key={term} type="button" onClick={() => search(term)}>{term}</button>)}</>}
        </p>
      </div>
    </div>
  </div>;
}
