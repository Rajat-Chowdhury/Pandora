"use client";

import { Check, Moon, UserRound } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

export type WorkspacePanel = "add" | "filters" | "profile" | "settings" | null;
// "add" is the real capture dialog (components/add-dialog.tsx); these are the simple panels.
const titles = { filters: "Filters", profile: "Profile", settings: "Settings" };
const descriptions = {
  filters: "Make a little space for what you’re looking for.",
  profile: "The person behind this collection.",
  settings: "A quiet workspace, by design.",
};

// shortcut: filter controls are previews until graph data lands (Phase 3).
export function WorkspacePanels({ panel, onClose, email, onReturnFocus }: {
  panel: WorkspacePanel;
  onClose: () => void;
  email: string;
  onReturnFocus: () => void;
}) {
  return (
    <Dialog open={panel !== null && panel !== "add"} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="workspace-dialog max-h-[85dvh] overflow-y-auto overscroll-contain p-6 motion-reduce:animate-none motion-reduce:transition-none sm:max-w-md" onCloseAutoFocus={(event) => {
        event.preventDefault(); onReturnFocus();
      }}>
        <DialogHeader><DialogTitle className="text-2xl">{panel && panel !== "add" ? titles[panel] : "Workspace"}</DialogTitle><DialogDescription>{panel && panel !== "add" ? descriptions[panel] : ""}</DialogDescription></DialogHeader>
        {panel === "filters" && <div className="space-y-4 pt-2">
          <p className="text-xs leading-5 text-muted-foreground">Available when the graph is connected.</p>
          <fieldset disabled className="divide-y rounded-lg border px-4"><legend className="sr-only">Graph visibility</legend>
            {["Tags", "Orphans", "Manual links", "Arrows"].map((name) => <label key={name} className="flex min-h-12 items-center justify-between gap-6 text-sm"><span>{name}</span><Switch disabled defaultChecked={name !== "Arrows"} aria-label={name} /></label>)}
          </fieldset>
          <div className="flex justify-between text-xs text-muted-foreground"><span>Groups · Display · Forces</span><span>Coming next</span></div>
        </div>}
        {panel === "profile" && <div className="space-y-5 pt-2">
          <div className="flex items-center gap-4"><div className="flex size-12 shrink-0 items-center justify-center rounded-full border bg-muted"><UserRound aria-hidden="true" className="size-5" /></div><div className="min-w-0"><p className="text-sm">Your account</p><p className="mt-1 break-words text-sm text-muted-foreground">{email}</p></div></div>
          <div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><Check aria-hidden="true" className="size-4" />Private, invite-only workspace</div>
        </div>}
        {panel === "settings" && <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between rounded-lg border p-4"><span className="flex items-center gap-3 text-sm"><Moon aria-hidden="true" className="size-4 text-muted-foreground" />Appearance</span><span className="text-sm text-muted-foreground">Dark</span></div>
          <p className="text-xs leading-5 text-muted-foreground">Motion follows your device’s reduced-motion preference. More settings will appear as the workspace grows.</p>
        </div>}
      </DialogContent>
    </Dialog>
  );
}
