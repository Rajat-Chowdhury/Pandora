"use client";

import { SegmentedControl } from "@/components/ui/segmented-control";

export function TagViewTabs({ value, onValueChange, popularOnly = false }: { value: string; onValueChange: (value: string) => void; popularOnly?: boolean }) {
  return <SegmentedControl label="Tag view" value={value} onValueChange={onValueChange} options={[{ value: "popular", label: "Popular" }, { value: "your-tags", label: "Your tags", disabled: popularOnly }]} />;
}
