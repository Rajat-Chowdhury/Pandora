"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { AddComposer } from "@/components/add-composer";
import { AddTextField } from "@/components/add-text-field";
import { ReferenceCard } from "@/components/reference-card";
import { AiStatusIcon } from "@/components/ai-status-icon";
import { LandingMesh } from "@/components/landing-mesh";
import samples from "@/lib/landing-samples.json";
import { toPopular } from "@/lib/popular";

const Graph = dynamic(() => import("@/components/graph-canvas"), { ssr: false });
const { items, rootColors } = toPopular(samples);
const roots = new Map(rootColors);
const graphItems = items.slice(0, 24);
const unchanged = () => {};

/** Cropped views of the real UI; inert keeps these illustrations out of the keyboard path. */
export function LandingProductArt({ kind }: { kind: "composer" | "tags" | "graph" }) {
  return <>{kind !== "graph" && <LandingMesh />}<div aria-hidden className={`landing-product-preview landing-product-${kind} workspace`}><div inert className="absolute inset-0">
    {kind === "composer" && <AddComposer links={[items[8].url]} onLinksChange={unchanged} tags={items[8].tags} onTagsChange={unchanged} rootColors={roots} existingTags={[]} tagMode={false} onTagModeChange={unchanged} submitDisabled={false} onSubmit={unchanged} status={<AiStatusIcon available message="Sample AI is ready." />} input={<AddTextField aria-label="Links, and what they are" value="A landing page reference for my next project." readOnly />} />}
    {kind === "tags" && <ReferenceCard item={items[13]} roots={roots} glow={false} />}
    {kind === "graph" && <Graph items={graphItems} rootColors={rootColors} query="" readOnly wheelZoom={false} focusOverview />}
  </div></div></>;
}

/** The same node renderer as the app, mounted only while this illustration is visible. */
export function LandingFeatureGraph() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => setActive(entries.at(-1)!.isIntersecting));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} aria-hidden inert className="pointer-events-none absolute inset-0">{active && <Graph items={items} rootColors={rootColors} query="" readOnly gestures={false} padding={{ top: 32, bottom: 72, side: 32 }} focusOverview />}</div>;
}
