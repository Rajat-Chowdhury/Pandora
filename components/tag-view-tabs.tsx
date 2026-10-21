"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { SegmentedControl } from "@/components/ui/segmented-control";

const HINT_SEEN = "pandora:popular-hint";

/** Your tags first (where you land), then the curated Popular graph (D-276). */
export function TagViewTabs({ value, onValueChange, popularOnly = false, hintPopular = false }: { value: string; onValueChange: (value: string) => void; popularOnly?: boolean; hintPopular?: boolean }) {
  // On an empty graph, point out Popular once, a few seconds after landing (a per-browser nicety).
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hintPopular) return;
    let seen = true;
    try { seen = localStorage.getItem(HINT_SEEN) === "1"; } catch {}
    if (seen) return;
    const show = setTimeout(() => {
      setHint(true);
      try { localStorage.setItem(HINT_SEEN, "1"); } catch {}
    }, 3000);
    const hide = setTimeout(() => setHint(false), 13000);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [hintPopular]);
  return <div className="relative">
    <SegmentedControl label="Tag view" value={value} onValueChange={(next) => { setHint(false); onValueChange(next); }} options={[{ value: "your-tags", label: "Your tags", disabled: popularOnly }, { value: "popular", label: "Popular" }]} />
    {hint && hintPopular && <div role="status" className="absolute top-full left-0 z-20 mt-3 flex w-64 items-start gap-2 rounded-xl border bg-popover p-3 text-xs leading-5 shadow-lg animate-in fade-in slide-in-from-top-1 duration-300 motion-reduce:animate-none">
      <span aria-hidden className="absolute -top-1.5 left-[111px] size-3 rotate-45 border-t border-l bg-popover" />
      <p className="flex-1">Starting fresh? Browse curated inspiration in <strong className="font-medium">Popular</strong> while you build your own graph.</p>
      <button type="button" aria-label="Dismiss tip" className="-m-1 rounded-full p-1 text-muted-foreground hover:text-foreground" onClick={() => setHint(false)}><X aria-hidden className="size-3.5" /></button>
    </div>}
  </div>;
}
