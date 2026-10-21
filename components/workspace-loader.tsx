"use client";

import { useEffect, useState } from "react";
import { Breathe } from "@/components/ui/breathe";

/**
 * Canvas loader (D-234): the breathing brand mark (D-235), a line of text and a Figma-style bar in the workspace gradient.
 * Fills the nearest positioned parent. `delay` hides it for fast loads, so a quick tab switch doesn't flash it.
 * shortcut: the bar eases towards 90% on a timer, not real progress; wire real progress if loads get long.
 */
export function WorkspaceLoader({ label = "Setting up your workspace", delay = 0 }: { label?: string; delay?: number }) {
  const [shown, setShown] = useState(delay === 0);
  useEffect(() => {
    if (shown) return;
    const timer = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(timer);
  }, [shown, delay]);
  if (!shown) return null;
  return (
    <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-5 text-sm text-muted-foreground">
      <Breathe size={56} />
      <p>{label}…</p>
      <div aria-hidden className="mt-2 h-2.5 w-[min(22rem,70vw)] rounded-full bg-muted">
        <div className="workspace-loader-bar h-full rounded-full" />
      </div>
    </div>
  );
}
