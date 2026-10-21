"use client";

import type { RefObject } from "react";
import { DockPanel } from "@/components/dock-panel";
import { GraphFilters, type GraphFiltersProps } from "@/components/graph-filters";

export function FiltersPanel({ open, onOpenChange, anchorRef, onReturnFocus, ...filters }: GraphFiltersProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: RefObject<HTMLDivElement | null>;
  onReturnFocus: () => void;
}) {
  return <DockPanel open={open} onOpenChange={onOpenChange} anchorRef={anchorRef} title="Filters" description="Make a little space for what you’re looking for."
    onCloseAutoFocus={event => { event.preventDefault(); onReturnFocus(); }}><GraphFilters {...filters} /></DockPanel>;
}
