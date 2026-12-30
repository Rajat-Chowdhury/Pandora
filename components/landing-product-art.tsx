"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AddComposer } from "@/components/add-composer";
import { AddTextField } from "@/components/add-text-field";
import { ReferenceCard } from "@/components/reference-card";
import { FavoriteToggle } from "@/components/favorite-button";
import { AiStatusIcon } from "@/components/ai-status-icon";
import { SearchComposer } from "@/components/search-composer";
import { LandingMesh } from "@/components/landing-mesh";
import samples from "@/lib/landing-samples.json";
import { sampleGraph } from "@/lib/sample-graph";
import "./landing-product-art.css";

const Graph = dynamic(() => import("@/components/graph-canvas"), { ssr: false });
const { items, rootColors } = sampleGraph(samples);
const roots = new Map(rootColors);
const graphItems = items.slice(0, 24);
const unchanged = () => {};
const mobileGraph = () => matchMedia("(max-width: 600px)").matches;
const subscribeMobileGraph = (notify: () => void) => {
  const media = matchMedia("(max-width: 600px)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

/** Cropped views of the real UI; inert keeps these illustrations out of the keyboard path. */
export function LandingProductArt({ kind, usage = false }: { kind: "composer" | "tags" | "graph" | "search"; usage?: boolean }) {
  return <div aria-hidden data-loading={kind === "composer" || kind === "search" ? "true" : undefined} className={`landing-product-preview landing-product-${kind} workspace`}>{kind !== "graph" && <div className="ai-usage-aura"><LandingMesh /></div>}<div inert className="absolute inset-0">
    {kind === "composer" && <AddComposer links={[items[8].url]} onLinksChange={unchanged} tags={items[8].tags} onTagsChange={unchanged} rootColors={roots} existingTags={[]} tagMode={false} onTagModeChange={unchanged} submitDisabled={false} onSubmit={unchanged} status={<AiStatusIcon available message="Sample AI is ready." />} input={<AddTextField aria-label="Links, and what they are" value="A landing page reference for my next project." readOnly />} />}
    {kind === "tags" && <ReferenceCard item={items[usage ? 37 : 13]} roots={roots} editable favoriteAction={<FavoriteToggle title={items[usage ? 37 : 13].title} on={false} onToggle={unchanged} />} onDelete={unchanged} onSaveTags={async () => ({ ok: true })} onRetag={async () => ({ tags: items[usage ? 37 : 13].tags })} />}
    {kind === "search" && <SearchArt />}
    {kind === "graph" && <Graph items={graphItems} rootColors={rootColors} query="" readOnly wheelZoom={false} focusOverview />}
  </div></div>;
}

function SearchArt() {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  return <SearchComposer value="Dark landing pages with gradients" onChange={unchanged} onSubmit={unchanged} pending={false} onAdd={unchanged} filtersOpen={false} onFit={unchanged} canFit inputRef={inputRef} dockRef={dockRef} onHeight={unchanged} />;
}

/** The same node renderer as the app, mounted only while this illustration is visible. */
export function LandingFeatureGraph() {
  const mobile = useSyncExternalStore(subscribeMobileGraph, mobileGraph, () => false);
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => setActive(entries.at(-1)!.isIntersecting));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} aria-hidden inert data-feature-graph-items={mobile ? 6 : items.length} className="pointer-events-none absolute inset-0">{active && <Graph items={mobile ? items.slice(0, 6) : items} rootColors={rootColors} query="" readOnly gestures={false} padding={{ top: 32, bottom: mobile ? 96 : 72, side: 32 }} focusOverview />}</div>;
}
