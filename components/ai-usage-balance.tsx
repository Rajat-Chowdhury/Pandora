"use client";

import { useEffect, useState } from "react";
import { type AiStatus } from "@/app/app/ai-actions";
import { loadAiStatus, readAiStatus } from "@/lib/ai-status-cache";
import { AiUsageSkeleton } from "@/components/ai-usage-skeleton";
import { activeOwnAi, OwnAiActive } from "@/components/own-ai-active";
import { aiAllowance } from "@/lib/ai-usage";

export function AiUsageBalance({ account }: { account: string }) {
  const [status, setStatus] = useState<AiStatus | undefined>(() => readAiStatus(account));
  useEffect(() => {
    let current = true;
    const refresh = () => { void loadAiStatus(account).then(value => { if (current) setStatus(value); }).catch(() => { if (current) setStatus({ connected: false, shared: null }); }); };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => { current = false; window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh); };
  }, [account]);
  const allowance = aiAllowance(status?.shared ?? null);
  const own = status && activeOwnAi(status);
  return <section aria-label="Your daily AI allowance" aria-busy={status === undefined} className="space-y-2 rounded-xl border bg-muted/30 p-4">
    <h3 className="text-sm font-medium">Pandora AI</h3>
    {own && <OwnAiActive provider={own.provider} />}
    {status === undefined ? <AiUsageSkeleton /> : allowance ? <>
      <p role="status" className="text-sm tabular-nums">{allowance.remaining} of {allowance.limit} uses left today</p>
      <div role="meter" aria-label="AI uses remaining" aria-valuemin={0} aria-valuemax={allowance.limit} aria-valuenow={allowance.remaining} className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full" style={{ width: `${allowance.fraction * 100}%`, background: "var(--brand-gradient)" }} /></div>
      <p className="text-xs leading-5 text-muted-foreground">Resets daily. Manual tags and local search stay available.</p>
    </> : <p role="status" className="text-xs text-muted-foreground">Usage unavailable. Check again when connected.</p>}
  </section>;
}
