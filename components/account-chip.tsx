import { TooltipHint } from "@/components/ui/tooltip";
import type { AccountIdentity } from "@/lib/auth-entry";

/** Account metadata comes from the verified session, never the editable display name. */
export function AccountChip({ identity }: { identity?: AccountIdentity }) {
  if (!identity) return null;
  const label = { google: "Google", github: "GitHub", dribbble: "Dribbble" }[identity.provider];
  return <div className="mb-6 flex justify-center"><TooltipHint content={`${label} · ${identity.account}`}><span tabIndex={0} data-account-chip className="inline-flex max-w-full items-center gap-2 rounded-full border bg-muted/50 px-3 py-2 text-xs text-muted-foreground" >
    {identity.provider === "google" ? /* eslint-disable-next-line @next/next/no-img-element -- local brand icon */
      <img src="/google.svg" alt="" width={16} height={16} /> : <span aria-hidden className={`size-4 shrink-0 mask-contain mask-center mask-no-repeat ${identity.provider === "github" ? "mask-[url(/github.svg)] bg-foreground" : "mask-[url(/dribbble.svg)] bg-[var(--brand-dribbble)]"}`} />}
    <span className="shrink-0 text-foreground">{label}</span><span aria-hidden>·</span><span className="min-w-0 truncate">{identity.account}</span>
  </span></TooltipHint></div>;
}
