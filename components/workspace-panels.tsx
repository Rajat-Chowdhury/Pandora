"use client";

import { type RefObject } from "react";
import { ProfileEditor } from "@/components/profile-editor";
import { AiSettings } from "@/components/ai-settings";
import { ConnectedApps } from "@/components/connected-apps";
import { FeedbackForm } from "@/components/feedback-form";
import { ExportOptions } from "@/components/export-options";
import { FiltersPanel } from "@/components/filters-panel";
import { type GraphFiltersProps } from "@/components/graph-filters";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AiUsageInfo } from "@/components/ai-usage-info";
import { PopupBody } from "@/components/ui/popup-body";
import { Button } from "@/components/ui/button";
import { AiUsageBalance } from "@/components/ai-usage-balance";
import { SHARED_DAILY_CALLS } from "@/lib/ai-usage";
import type { AccountIdentity } from "@/lib/auth-entry";

export type WorkspacePanel = "add" | "filters" | "profile" | "settings" | "export" | "feedback" | "ai-usage" | null;
// "add" is the real capture dialog (components/add-dialog.tsx); these are the simple panels.
const titles = { profile: "Profile", settings: "Settings", feedback: "Feedback", export: "Export graph", "ai-usage": "Pandora AI usage" };
const descriptions = {
  profile: "The person behind this collection.",
  settings: "A quiet workspace, by design.",
  feedback: "Help shape Pandora. Tell us what you think.",
  export: "Take your inspirations with you.",
  "ai-usage": `${SHARED_DAILY_CALLS} free AI uses daily. No API key needed.`,
};

export function WorkspacePanels({ panel, onClose, email, name, profileAvatar, interests, identity, onReturnFocus, anchorRef, ...filters }: {
  panel: WorkspacePanel;
  onClose: () => void;
  email: string;
  name?: string;
  profileAvatar?: string;
  interests?: string[];
  identity?: AccountIdentity;
  onReturnFocus: () => void;
  anchorRef: RefObject<HTMLDivElement | null>;
} & GraphFiltersProps) {
  if (panel === "filters") return (
    <FiltersPanel open onOpenChange={(open) => { if (!open) onClose(); }} anchorRef={anchorRef} onReturnFocus={onReturnFocus} {...filters} />
  );
  return (
    <Dialog open={panel !== null && panel !== "add"} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className={`workspace-dialog max-h-[calc(100dvh-2rem)] flex flex-col gap-0 overflow-hidden p-0 motion-reduce:animate-none motion-reduce:transition-none ${panel === "ai-usage" ? "sm:max-w-5xl" : panel === "profile" ? "h-[calc(100dvh-2rem)] sm:h-auto sm:max-w-xl" : panel === "settings" ? "sm:max-w-xl" : "sm:max-w-md"}`} onOpenAutoFocus={(event) => {
        event.preventDefault();
        if (event.target instanceof HTMLElement) event.target.focus();
      }} onCloseAutoFocus={(event) => {
        event.preventDefault(); onReturnFocus();
      }}>
        <DialogHeader><DialogTitle className="text-2xl">{panel && panel !== "add" ? titles[panel] : "Workspace"}</DialogTitle><DialogDescription>{panel && panel !== "add" ? descriptions[panel] : ""}</DialogDescription></DialogHeader>
        {panel === "feedback" && <FeedbackForm onDone={onClose} />}
        {panel === "export" && <PopupBody><ExportOptions /></PopupBody>}
        {panel === "ai-usage" && <PopupBody data-usage-scroll role="region" aria-label="AI usage information" className="space-y-5"><AiUsageBalance key={email} account={email} /><AiUsageInfo illustrated moreInfo /></PopupBody>}
        {panel === "profile" && <ProfileEditor name={name} avatar={profileAvatar} interests={interests} identity={identity} onSaved={onClose} />}
        {panel === "settings" && <>
          <PopupBody className="space-y-8">
            <AiSettings key={email} account={email} />
            <ConnectedApps key={`apps-${email}`} />
          </PopupBody>
          {/* Choices save as you pick them (D-428); Apply just closes while any switch finishes in the background. */}
          <div data-popup-footer className="flex shrink-0 justify-end px-6 pt-3 pb-6"><Button type="button" onClick={onClose}>Apply</Button></div>
        </>}
      </DialogContent>
    </Dialog>
  );
}
