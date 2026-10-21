"use client";

import dynamic from "next/dynamic";
import { AddComposer } from "@/components/add-composer";
import { AddTextField } from "@/components/add-text-field";
import { ReferenceCard } from "@/components/reference-card";
import { AiStatusIcon } from "@/components/ai-status-icon";
import samples from "@/lib/landing-samples.json";
import { toPopular } from "@/lib/popular";

const Graph = dynamic(() => import("@/components/graph-canvas"), { ssr: false });
const { items, rootColors } = toPopular(samples);
const roots = new Map(rootColors);
const graphItems = items.slice(0, 24);
const unchanged = () => {};

/** Cropped views of the real UI; inert keeps these illustrations out of the keyboard path. */
export function LandingProductArt({ kind }: { kind: "composer" | "tags" | "graph" }) {
  return <div aria-hidden className={`landing-product-preview landing-product-${kind} workspace`}><div inert={kind !== "graph"} className="absolute inset-0">
    {kind === "composer" && <AddComposer links={[items[8].url]} onLinksChange={unchanged} tags={items[8].tags} onTagsChange={unchanged} rootColors={roots} existingTags={[]} tagMode={false} onTagModeChange={unchanged} submitDisabled={false} onSubmit={unchanged} status={<AiStatusIcon available message="Sample AI is ready." />} input={<AddTextField aria-label="Links, and what they are" value="A landing page reference for my next project." readOnly />} />}
    {kind === "tags" && <ReferenceCard item={items[13]} roots={roots} glow={false} />}
    {kind === "graph" && <Graph items={graphItems} rootColors={rootColors} query="" readOnly wheelZoom={false} focusOverview />}
  </div></div>;
}
