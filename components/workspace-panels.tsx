"use client";

import { Check, Moon, UserRound } from "lucide-react";
import type { RefObject } from "react";
import { AiSettings } from "@/components/ai-settings";
import { Button } from "@/components/ui/button";
import { DockPanel } from "@/components/dock-panel";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

export type WorkspacePanel = "add" | "search" | "filters" | "profile" | "settings" | null;
// "add" is the real capture dialog (components/add-dialog.tsx); these are the simple panels.
const titles = { filters: "Filters", profile: "Profile", settings: "Settings" };
const descriptions = {
  filters: "Make a little space for what you’re looking for.",
  profile: "The person behind this collection.",
  settings: "A quiet workspace, by design.",
};

// shortcut: filter controls are previews until graph data lands (Phase 3).
export function WorkspacePanels({ panel, onClose, email, onReturnFocus, anchorRef, query, onQueryChange, results = null, suggestion = null, backgroundMotion, onBackgroundMotionChange }: {
  panel: WorkspacePanel;
  onClose: () => void;
  email: string;
  onReturnFocus: () => void;
  anchorRef: RefObject<HTMLDivElement | null>;
  query: string;
  onQueryChange: (query: string) => void;
  /** Links matching the query; null when there is no query. */
  results?: number | null;
  suggestion?: string | null;
  backgroundMotion: boolean;
  onBackgroundMotionChange: (enabled: boolean) => void;
}) {
  if (panel === "search" || panel === "filters") return (
    <DockPanel key={panel} open onOpenChange={(open) => { if (!open) onClose(); }} anchorRef={anchorRef}
      title={panel === "search" ? "Search inspirations" : titles.filters}
      description={panel === "search" ? "Find a link, a thought, a connection." : descriptions.filters}
      onCloseAutoFocus={(event) => { event.preventDefault(); onReturnFocus(); }}>
      {panel === "search" ? <div className="space-y-3">
        <Input aria-label="Search inspirations" name="search" type="search" autoComplete="off" placeholder="Search inspirations…" value={query} onChange={(event) => onQueryChange(event.target.value)} className="h-11" />
        <p role="status" aria-live="polite" className="text-xs leading-5 text-muted-foreground">
          {results === null
            ? "Describe it in your own words: “a card with an ascii background”. Typos are fine."
            : results > 0
              ? `${results} ${results === 1 ? "link matches" : "links match"}. They stay lit on the graph; Reset view fits them.`
              : `No links match “${query.trim()}”.`}
        </p>
        {results === 0 && suggestion && (
          <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => onQueryChange(suggestion)}>
            Did you mean “{suggestion}”?
          </Button>
        )}
      </div> : <div className="space-y-4">
        <p className="text-xs leading-5 text-muted-foreground">Available when the graph is connected.</p>
        <fieldset disabled className="divide-y rounded-lg border px-4"><legend className="sr-only">Graph visibility</legend>
          {["Tags", "Orphans", "Manual links", "Arrows"].map((name) => <label key={name} className="flex min-h-12 items-center justify-between gap-6 text-sm"><span>{name}</span><Switch disabled defaultChecked={name !== "Arrows"} aria-label={name} /></label>)}
        </fieldset>
        <p className="text-xs text-muted-foreground">Groups · Display · Forces — coming next</p>
      </div>}
    </DockPanel>
  );
  return (
    <Dialog open={panel !== null && panel !== "add"} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="workspace-dialog max-h-[85dvh] overflow-y-auto overscroll-contain p-6 motion-reduce:animate-none motion-reduce:transition-none sm:max-w-md" onCloseAutoFocus={(event) => {
        event.preventDefault(); onReturnFocus();
      }}>
        <DialogHeader><DialogTitle className="text-2xl">{panel && panel !== "add" ? titles[panel] : "Workspace"}</DialogTitle><DialogDescription>{panel && panel !== "add" ? descriptions[panel] : ""}</DialogDescription></DialogHeader>
        {panel === "profile" && <div className="space-y-5 pt-2">
          <div className="flex items-center gap-4"><div className="flex size-12 shrink-0 items-center justify-center rounded-full border bg-muted"><UserRound aria-hidden="true" className="size-5" /></div><div className="min-w-0"><p className="text-sm">Your account</p><p className="mt-1 break-words text-sm text-muted-foreground">{email}</p></div></div>
          <div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><Check aria-hidden="true" className="size-4" />Private, invite-only workspace</div>
        </div>}
        {panel === "settings" && <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between rounded-lg border p-4"><span className="flex items-center gap-3 text-sm"><Moon aria-hidden="true" className="size-4 text-muted-foreground" />Appearance</span><span className="text-sm text-muted-foreground">Dark</span></div>
          <label className="flex min-h-12 items-center justify-between gap-4 rounded-lg border p-4 text-sm"><span>Background motion</span><Switch checked={backgroundMotion} onCheckedChange={onBackgroundMotionChange} aria-label="Background motion" /></label>
          <AiSettings />
          <p className="text-xs leading-5 text-muted-foreground">Motion follows your device’s reduced-motion preference. More settings will appear as the workspace grows.</p>
        </div>}
      </DialogContent>
    </Dialog>
  );
}
