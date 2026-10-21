"use client";

import type { ReactNode } from "react";
import { RadioGroup } from "radix-ui";

export function SegmentedControl({ label, value, onValueChange, options }: { label: string; value: string; onValueChange: (value: string) => void; options: readonly { value: string; label: ReactNode; disabled?: boolean }[] }) {
  return <RadioGroup.Root orientation="horizontal" aria-label={label} value={value} onValueChange={onValueChange} className="workspace-top-tabs inline-flex max-w-full gap-1 rounded-full border p-1">
    {options.map((option) => <RadioGroup.Item key={option.value} value={option.value} disabled={option.disabled} className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs text-muted-foreground hover:text-foreground">{option.label}</RadioGroup.Item>)}
  </RadioGroup.Root>;
}
