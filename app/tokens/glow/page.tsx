"use client";

import dynamic from "next/dynamic";
import { Maximize, Plus, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });

export default function GlowPreview() {
  const [processing, setProcessing] = useState(true);
  return <main className="mx-auto max-w-4xl px-4 py-16">
    <h1 className="text-3xl">Processing glow</h1>
    <p className="mt-3 text-sm text-muted-foreground">A preview of the current border motion and surrounding glow. No search or AI request runs here.</p>
    <div className="workspace relative mt-8 flex h-64 items-center justify-center rounded-3xl border px-6" data-populated="true" data-loading={processing} data-background-motion="true" aria-label="Processing glow preview">
      <div className="workspace-dock-shell relative isolate w-full" data-mode="composer">
        <div aria-hidden="true" className="workspace-aura pointer-events-none absolute -z-10" style={{ height: 74, borderRadius: 37 }}><WorkspaceMesh dock /></div>
        <div aria-hidden="true" className="workspace-dock workspace-composer relative flex min-h-[58px] items-center gap-4 border p-4 text-sm">
          <Plus className="size-4 shrink-0" />
          <span className="flex-1 text-muted-foreground">Search inspirations…</span>
          <SlidersHorizontal className="size-4 shrink-0" />
          <Maximize className="size-4 shrink-0" />
        </div>
      </div>
    </div>
    <Button className="mt-6" variant="outline" aria-pressed={processing} onClick={() => setProcessing((active) => !active)}>{processing ? "Stop processing preview" : "Show processing glow"}</Button>
  </main>;
}
