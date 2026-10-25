"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { AddComposer } from "@/components/add-composer";
import { AddTextField } from "@/components/add-text-field";
import { AiStatusIcon } from "@/components/ai-status-icon";
import { DockAura } from "@/components/dock-aura";
import { SearchComposer } from "@/components/search-composer";
import { Button } from "@/components/ui/button";
import samples from "@/lib/landing-samples.json";
import { toPopular } from "@/lib/popular";

const Graph = dynamic(() => import("@/components/graph-canvas"), { ssr: false });
const sample = toPopular(samples);
const unchanged = () => {};

export default function GlowPreview() {
  const [mode, setMode] = useState<"add" | "search">("add");
  const [phase, setPhase] = useState<"running" | "finished" | "stopped">("running");
  const processing = phase === "running";
  const [height, setHeight] = useState(58);
  const input = useRef<HTMLTextAreaElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const adding = mode === "add";
  const items = sample.items.slice(0, adding && phase === "finished" ? 9 : 8);
  const reset = (next: "add" | "search") => { setMode(next); setPhase("running"); };
  return <main className="mx-auto max-w-5xl px-4 py-10">
    <h1 className="text-3xl">Canvas processing states</h1>
    <p className="mt-3 text-sm text-muted-foreground">The app’s actual graph, composers and processing glow. This local simulation saves nothing and uses no AI quota.</p>
    <div className="my-6 flex flex-wrap gap-3" role="group" aria-label="Preview scenario">
      <Button variant="outline" aria-pressed={adding} onClick={() => reset("add")}>Adding a node</Button>
      <Button variant="outline" aria-pressed={!adding} onClick={() => reset("search")}>Search running</Button>
    </div>
    <section aria-label="Processing glow preview" className="workspace relative isolate h-[min(70dvh,640px)] min-h-96 overflow-hidden rounded-3xl border" data-populated="true" data-loading={processing} data-background-motion="true">
      <Graph key={mode} items={items} rootColors={sample.rootColors} query={!adding && phase === "finished" ? "motion" : ""} readOnly demoCards focusId={adding && phase === "finished" ? sample.items[8].id : undefined} padding={{top:64,bottom:220,side:40}} />
      <p role="status" className="pointer-events-none absolute inset-x-4 top-5 text-center text-sm text-muted-foreground">{processing ? adding ? "Adding your reference…" : "Searching your collection…" : phase === "stopped" ? "Preview stopped" : adding ? "New node added" : "Search complete: motion matches highlighted"}</p>
      <div className="absolute inset-x-0 bottom-0 z-10 p-3 sm:p-6">
        <div className="workspace-dock-shell relative isolate mx-auto w-full" data-mode="composer">
          <DockAura active={processing} height={adding ? undefined : height} />
          {adding ? <AddComposer links={[sample.items[8].url]} onLinksChange={unchanged} tags={[]} onTagsChange={unchanged} rootColors={new Map(sample.rootColors)} existingTags={[]} tagMode={false} onTagModeChange={unchanged} running={processing} submitDisabled={false} onSubmit={() => setPhase("running")} onStop={() => setPhase("stopped")} input={<AddTextField aria-label="Preview link description" value="A new design reference for my collection" readOnly />} status={<AiStatusIcon available message="AI tags them for you." />} />
            : <SearchComposer value="motion" onChange={unchanged} onSubmit={() => setPhase("running")} pending={processing} onStop={() => setPhase("stopped")} onAdd={() => reset("add")} filtersOpen={false} onFit={unchanged} canFit={false} inputRef={input} dockRef={dock} onHeight={setHeight} />}
        </div>
      </div>
    </section>
    <Button className="mt-6" variant="outline" onClick={() => setPhase(processing ? "finished" : "running")}>{processing ? "Finish preview" : "Replay processing"}</Button>
    <p className="mt-3 text-sm text-muted-foreground">The glow enters after 400ms and fades when work finishes. Reduced motion keeps it still.</p>
  </main>;
}
