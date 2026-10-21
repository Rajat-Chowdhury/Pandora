"use client";

import { Share2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { markSharePrompted } from "@/app/app/actions";
import { Button } from "@/components/ui/button";

/** Shown once, after 5 saved links (D-213). Share opens the system share sheet or copies the link; either answer records it. */
export function SharePrompt() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const close = () => {
    setOpen(false);
    void markSharePrompted().catch(() => {}); // worst case it shows once more next time
  };
  const share = async () => {
    const data = { title: "Pandora", text: "Save the sites and details you notice. Find them again on a graph.", url: location.origin };
    try {
      if (typeof navigator.share === "function") await navigator.share(data);
      else {
        await navigator.clipboard.writeText(data.url);
        toast.success("Link copied. Thanks for sharing Pandora.");
      }
      close();
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) toast.error("Couldn't share. Copy Pandora's address from the address bar instead.");
    }
  };
  return <section role="dialog" aria-modal="false" aria-labelledby="share-prompt-title" className="card-glow relative workspace-notice mx-auto mb-2 flex w-[min(30rem,100%)] items-center gap-3 rounded-xl border p-2 pl-4 text-xs">
    <div className="min-w-0 flex-1">
      <h2 id="share-prompt-title" className="text-sm font-medium">Enjoying Pandora?</h2>
      <p className="text-muted-foreground">Please share us with the community.</p>
    </div>
    <Button size="sm" className="gap-1.5 rounded-full [background:var(--control-accent)] text-[var(--control-accent-foreground)] hover:opacity-90" onClick={share}><Share2 aria-hidden className="size-3.5" />Share</Button>
    <Button variant="ghost" size="icon-xs" aria-label="Not now" title="Not now" onClick={close}><X aria-hidden /></Button>
  </section>;
}
