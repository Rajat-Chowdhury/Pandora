"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { PopupBody } from "@/components/ui/popup-body";

export const SHORTCUTS: [string, string][] = [
  ["N  or  Ctrl/⌘ K", "Add a link"],
  ["/", "Search"],
  ["Enter (in Search)", "Ask your AI"],
  ["F", "Fit the graph (Reset view)"],
  ["← →", "Previous / next search result or added link"],
  ["Esc", "Close a card or panel"],
  ["?", "This list"],
];

/** The `?` cheatsheet (Phase 3 slice 2). */
export function Shortcuts({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>They work anywhere except while you&rsquo;re typing.</DialogDescription>
        </DialogHeader>
        <PopupBody><dl className="divide-y rounded-lg border text-sm">
          {SHORTCUTS.map(([keys, what]) => (
            <div key={keys} className="flex items-center justify-between gap-4 px-3 py-2">
              <dt className="text-muted-foreground">{what}</dt>
              <dd>
                <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs whitespace-pre">{keys}</kbd>
              </dd>
            </div>
          ))}
        </dl></PopupBody>
      </DialogContent>
    </Dialog>
  );
}
