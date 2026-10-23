"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { getDiscoveryPreference, setDiscoveryPreference } from "@/app/app/discovery-actions";

export function DiscoveryPreference() {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  useEffect(() => {
    let active = true;
    void getDiscoveryPreference().then(result => {
      if (!active) return;
      setEnabled(result.enabled); setError(result.error ?? ""); setReady(!result.error);
    }).catch(() => { if (active) setError("Community discovery isn't available yet."); });
    return () => { active = false; };
  }, []);
  return <section aria-labelledby="discovery-title" className="space-y-3">
    <div className="flex items-center justify-between gap-4">
      <label id="discovery-title" htmlFor="discovery-enabled" className="text-sm">Contribute to Popular</label>
      <Switch id="discovery-enabled" checked={enabled} disabled={!ready || pending} aria-describedby="discovery-description" onCheckedChange={value => start(async () => {
        try {
          const result = await setDiscoveryPreference(value);
          if (result.error) return void toast.error(result.error);
          setEnabled(value); toast.success(value ? "Community discovery enabled." : "Community discovery disabled.");
        } catch { toast.error("Couldn't update community discovery. Try again."); }
      })} />
    </div>
    <p id="discovery-description" className="text-xs leading-5 text-muted-foreground">Off by default. When enabled, new public links you save independently can contribute to monthly Popular recommendations. Imports and saves from Popular don’t count. Your notes, custom titles, tags and identity stay private. New recommendations are reviewed before publication. Turning this off removes your discovery signals. This setting saves immediately.</p>
    {error && <p role="status" className="text-xs text-muted-foreground">{error}</p>}
  </section>;
}
