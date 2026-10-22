"use client";

import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { DockPanel } from "@/components/dock-panel";
import { GraphFilters, type GraphFiltersProps } from "@/components/graph-filters";

export function FiltersPanel({ open, onOpenChange, anchorRef, onReturnFocus, onManageTags, ...filters }: GraphFiltersProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: RefObject<HTMLDivElement | null>;
  onReturnFocus: () => void;
}) {
  return <DockPanel open={open} onOpenChange={onOpenChange} anchorRef={anchorRef} title="Filters" footer={onManageTags && <Button variant="outline" size="sm" className="w-full" onClick={onManageTags}>Manage tags…</Button>} description="Make a little space for what you’re looking for."
    onCloseAutoFocus={event => { event.preventDefault(); onReturnFocus(); }}><GraphFilters {...filters} /></DockPanel>;
}
