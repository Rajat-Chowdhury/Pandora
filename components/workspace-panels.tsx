"use client";

import { Check, UserRound, X } from "lucide-react";
import { type RefObject } from "react";
import { Avatar } from "radix-ui";
import { AiSettings } from "@/components/ai-settings";
import { Button } from "@/components/ui/button";
import { FeedbackForm } from "@/components/feedback-form";
import { ExportOptions } from "@/components/export-options";
import { DockPanel } from "@/components/dock-panel";
import { GraphFilters, type GraphFiltersProps } from "@/components/graph-filters";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

export type WorkspacePanel = "add" | "filters" | "profile" | "settings" | "export" | "feedback" | null;
// "add" is the real capture dialog (components/add-dialog.tsx); these are the simple panels.
const titles = { filters: "Filters", profile: "Profile", settings: "Settings", feedback: "Feedback", export: "Export graph" };
const descriptions = {
  filters: "Make a little space for what you’re looking for.",
  profile: "The person behind this collection.",
  settings: "A quiet workspace, by design.",
  feedback: "Help shape Pandora. Tell us what you think.",
  export: "Take your inspirations with you.",
};

export function WorkspacePanels({ panel, onClose, email, name, avatarUrl, onReturnFocus, anchorRef, backgroundMotion, onBackgroundMotionChange, ...filters }: {
  panel: WorkspacePanel;
  onClose: () => void;
  email: string;
  name?: string;
  avatarUrl?: string;
  onReturnFocus: () => void;
  anchorRef: RefObject<HTMLDivElement | null>;
  backgroundMotion: boolean;
  onBackgroundMotionChange: (enabled: boolean) => void;
} & GraphFiltersProps) {
  if (panel === "filters") return (
    <DockPanel open onOpenChange={(open) => { if (!open) onClose(); }} anchorRef={anchorRef} title={titles.filters} description={descriptions.filters}
      onCloseAutoFocus={(event) => { event.preventDefault(); onReturnFocus(); }}>
      <GraphFilters {...filters} />
    </DockPanel>
  );
  return (
    <Dialog open={panel !== null && panel !== "add"} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={panel !== "settings"} className={`workspace-dialog max-h-[85dvh] overflow-y-auto overscroll-contain p-6 motion-reduce:animate-none motion-reduce:transition-none ${panel === "settings" ? "sm:max-w-xl" : "sm:max-w-md"}`} onOpenAutoFocus={(event) => {
        event.preventDefault();
        if (event.target instanceof HTMLElement) event.target.focus();
      }} onCloseAutoFocus={(event) => {
        event.preventDefault(); onReturnFocus();
      }}>
        <DialogHeader><div className="flex items-center justify-between gap-4"><DialogTitle className="text-2xl">{panel && panel !== "add" ? titles[panel] : "Workspace"}</DialogTitle>{panel === "settings" && <DialogClose asChild><Button variant="ghost" size="icon" aria-label="Close"><X aria-hidden /></Button></DialogClose>}</div><DialogDescription>{panel && panel !== "add" ? descriptions[panel] : ""}</DialogDescription></DialogHeader>
        {panel === "feedback" && <FeedbackForm />}
        {panel === "export" && <ExportOptions />}
        {panel === "profile" && <div className="space-y-5 pt-2">
          <div className="flex items-center gap-4"><Avatar.Root className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted"><Avatar.Image src={avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /><Avatar.Fallback><UserRound aria-hidden="true" className="size-5" /></Avatar.Fallback></Avatar.Root><div className="min-w-0"><p className="text-sm">{name || "Your account"}</p><p className="mt-1 break-words text-sm text-muted-foreground">{email}</p></div></div>
          <div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><Check aria-hidden="true" className="size-4" />Private workspace. Only you can see your links</div>
        </div>}
        {panel === "settings" && <div className="space-y-4 pt-2">
          <label className="flex min-h-12 items-center justify-between gap-4 rounded-lg border p-4 text-sm"><span className="space-y-1"><span className="block">Background motion</span><span id="background-motion-hint" className="block text-xs leading-5 text-muted-foreground">Animates the empty canvas and the glows around the toolbar and Add button. Turn off to keep these effects still.</span></span><Switch checked={backgroundMotion} onCheckedChange={onBackgroundMotionChange} aria-label="Background motion" aria-describedby="background-motion-hint" /></label>
          <AiSettings account={email} />
          <p className="text-xs leading-5 text-muted-foreground">Motion follows your device’s reduced-motion preference. More settings will appear as the workspace grows.</p>
        </div>}
      </DialogContent>
    </Dialog>
  );
}
