"use client";

import { LayoutGrid, Network } from "lucide-react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { GraphView } from "@/lib/graph-view";

/** The same links as a graph or as cards (D-440). */
export function ViewTabs({ value, onValueChange }: { value: GraphView["layout"]; onValueChange: (value: GraphView["layout"]) => void }) {
  return <SegmentedControl label="View" value={value} onValueChange={(next) => onValueChange(next as GraphView["layout"])} options={[
    { value: "graph", label: <><Network aria-hidden className="size-3.5" />Graph</> },
    { value: "grid", label: <><LayoutGrid aria-hidden className="size-3.5" />Grid</> },
  ]} />;
}
