"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Breathe } from "@/components/ui/breathe";
import { beginLoading, endLoading } from "@/lib/loading-progress";

export const WorkspaceStartup = createContext<{ loading: boolean; finish: () => void } | null>(null);

/** One mounted loader covers authentication, streamed data, the graph import and its first layout. */
export function WorkspaceScreen({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const finish = useCallback(() => setLoading(false), []);
  return <div className="relative h-full">
    {loading && <WorkspaceLoader />}
    <WorkspaceStartup value={{ loading, finish }}>
      <div className="h-full" inert={loading} aria-hidden={loading || undefined} style={{ visibility: loading ? "hidden" : undefined }}>{children}</div>
    </WorkspaceStartup>
  </div>;
}

/**
 * Canvas loader (D-234): the breathing brand mark (D-235), a line of text and a Figma-style bar in the workspace gradient.
 * Fills the nearest positioned parent. `delay` hides it for fast loads, so a quick tab switch doesn't flash it.
 * shortcut: the bar eases towards 90% on a timer, not real progress; wire real progress if loads get long.
 */
export function WorkspaceLoader({ label = "Setting up your workspace", delay = 0 }: { label?: string; delay?: number }) {
  const startup = useContext(WorkspaceStartup);
  const [shown, setShown] = useState(delay === 0);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!shown || startup?.loading) return;
    const elapsed = beginLoading();
    bar.current!.style.animationDelay = `-${elapsed}ms`;
    return endLoading;
  }, [shown, startup?.loading]);
  useEffect(() => {
    if (shown) return;
    const timer = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(timer);
  }, [shown, delay]);
  if (!shown || startup?.loading) return null;
  return (
    <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-5 text-sm text-muted-foreground">
      <Breathe size={56} />
      <p>{label}…</p>
      <div aria-hidden className="mt-2 h-2.5 w-[min(22rem,70vw)] rounded-full bg-muted">
        <div ref={bar} className="workspace-loader-bar h-full rounded-full" />
      </div>
    </div>
  );
}
