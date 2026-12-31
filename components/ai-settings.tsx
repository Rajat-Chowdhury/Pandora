"use client";

import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import type { AiStatus } from "@/app/app/ai-actions";
import { AiUsageSkeleton } from "@/components/ai-usage-skeleton";
import { loadAiStatus, readAiStatus } from "@/lib/ai-status-cache";
import { aiAllowance } from "@/lib/ai-usage";

/** Settings → AI: what's left of today's included Pandora AI. Your own AI connects as an app below it (D-445). */
export function AiSettings({ account }: { account: string }) {
  const [status, setStatus] = useState<AiStatus | undefined>(() => readAiStatus(account));
  useEffect(() => {
    let current = true;
    loadAiStatus(account).then((next) => { if (current) setStatus(next); }).catch(() => { if (current) setStatus({ connected: false, shared: null }); });
    return () => { current = false; };
  }, [account]);
  const allowance = aiAllowance(status?.shared ?? null);

  return (
    <section aria-labelledby="ai-settings" aria-busy={!status} className="space-y-4">
      <h3 id="ai-settings" className="flex items-center gap-2 font-sans text-sm"><Sparkles aria-hidden className="size-4 text-ink-muted" />AI tagging and search</h3>
      <div className="space-y-3 rounded-xl border bg-surface p-4">
        <div className="flex items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm"><span aria-hidden className="brand-icon size-5 shrink-0" />Pandora AI</p><span className="rounded-full border bg-subtle px-2 py-0.5 text-[11px]">{allowance ? allowance.remaining > 0 ? "Included, free" : "Used up today" : status ? "Unavailable" : "Checking"}</span></div>
        {!status ? <AiUsageSkeleton description={false} /> : <>
          <p role="status" className="text-sm font-medium tabular-nums">{allowance ? `${allowance.remaining} of ${allowance.limit} uses left today` : "Usage unavailable right now."}</p>
          <div {...(allowance && { role: "meter", "aria-label": "Pandora AI remaining usage", "aria-valuemin": 0, "aria-valuemax": allowance.limit, "aria-valuenow": allowance.remaining })} className="h-1.5 overflow-hidden rounded-full bg-subtle"><div className="h-full" style={{ width: `${(allowance?.fraction ?? 0) * 100}%`, background: "var(--brand-gradient)" }} /></div>
        </>}
        <p className="text-xs leading-5 text-ink-muted">AI tags and searches are included. Your allowance resets daily; manual tags and local search always stay available.</p>
      </div>
    </section>
  );
}
