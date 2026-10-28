"use client";

import { ChevronRight, KeyRound, Plus, Search, Tags } from "lucide-react";
import { MAX_ADD } from "@/lib/ai-tags";
import { LandingProductArt } from "@/components/landing-product-art";

const GLASS_SURFACE = "bg-card supports-[backdrop-filter]:bg-[var(--surface-glass)] supports-[backdrop-filter]:backdrop-filter-[var(--surface-glass-filter)] [@media(prefers-reduced-transparency:reduce)]:bg-card [@media(prefers-reduced-transparency:reduce)]:backdrop-filter-none";

const ACTIONS = [
  { title: "Adding links", unit: "per Add", caption: `Up to ${MAX_ADD} links`, compactDetail: `Add up to ${MAX_ADD} links together for 1 use.`, Icon: Plus, colour: "var(--workspace-blue-soft)", art: "composer", detail: `Paste up to ${MAX_ADD} links. Each Add counts as one use and tags them together in a single request.` },
  { title: "AI search", unit: "per search", caption: "Enter or Send", compactDetail: "1 use per search sent with Enter or Send.", Icon: Search, colour: "var(--workspace-pink)", art: "search", detail: "A completed AI search sent with Enter or Send counts as one use. Typing to filter stays unlimited." },
  { title: "Auto-tagging", unit: "per batch", caption: "Saved now. Tagged later.", compactDetail: "Saved now, tagged later. 1 use per batch.", Icon: Tags, colour: "var(--workspace-peach)", art: "tags", detail: "Links saved while AI is busy or used up are tagged together later, using one use per batch. One repair retry for unreadable tags is included." },
] as const;

/** One explanation for the landing page, profile dialog and empty collection. */
export function AiUsageInfo({ illustrated = false, compact = false, moreInfo = false }: { illustrated?: boolean; compact?: boolean; moreInfo?: boolean }) {
  const chipClass = "flex items-center gap-2 " + (compact ? `rounded-full border px-3 py-2 ${GLASS_SURFACE}` : "");
  return <div data-ai-usage-info data-illustrated={illustrated || undefined} data-compact={compact || undefined} className="space-y-5 text-left">
    <div data-card-glow-group={!illustrated || undefined} className="grid gap-3 sm:grid-cols-3">
      {ACTIONS.map(({ title, unit, caption, compactDetail, Icon, colour, art, detail }) => <article key={title} className={"relative min-w-0 overflow-hidden rounded-3xl border border-foreground/5 " + (!illustrated ? "card-glow " : "") + (illustrated ? "ai-usage-card bg-card" : compact ? `p-4 ${GLASS_SURFACE}` : "bg-card px-4 py-8 text-center")}>
        {illustrated ? <div className="ai-usage-art"><LandingProductArt kind={art} usage /></div> : <Icon aria-hidden className={compact ? "mb-4 size-5 text-muted-foreground" : "mx-auto mb-6 size-9"} style={compact ? undefined : { color: colour }} />}
        <div className={illustrated ? "ai-usage-copy" : undefined}>
        <h3 className="font-sans text-sm font-medium">{title}</h3>
        {!illustrated && !compact && <p className="mt-3"><span className="text-4xl font-medium tabular-nums">1</span><span className="ml-1 text-xs text-muted-foreground">use {unit}</span></p>}
        <p className={compact ? "mt-1 text-sm leading-5 text-muted-foreground" : "mt-2 text-xs text-muted-foreground"}>{illustrated ? detail : compact ? compactDetail : caption}</p>
        </div>
      </article>)}
    </div>
    <div className="space-y-3 text-center">
      <h3 className="font-sans text-xs text-muted-foreground">Doesn’t use your AI allowance</h3>
      <ul className={"flex flex-wrap justify-center text-xs " + (compact ? "gap-2" : "gap-x-6 gap-y-3 ") + (illustrated ? "ai-usage-chips" : "")}>
        <li className={chipClass}><Search aria-hidden className="size-4 text-muted-foreground" />Local filtering</li>
        <li className={chipClass}><Tags aria-hidden className="size-4 text-muted-foreground" />Manual tags &amp; browsing</li>
        <li className={chipClass}><KeyRound aria-hidden className="size-4 text-muted-foreground" />Your own AI service</li>
      </ul>
    </div>

    {moreInfo && <details className="group" onToggle={event => {
      const details = event.currentTarget;
      if (!details.open) return;
      requestAnimationFrame(() => {
        const body = details.closest<HTMLElement>("[data-popup-body]");
        if (!body || !details.open) return;
        body.scrollTo({ top: body.scrollTop + details.getBoundingClientRect().top - body.getBoundingClientRect().top - parseFloat(getComputedStyle(body).paddingTop), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      });
    }}>
      <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"><ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" />More info</summary>
      <dl className="mt-4 space-y-4 text-sm leading-6 text-muted-foreground">
        <div><dt className="font-medium text-foreground">What counts as a use?</dt><dd>One use is counted when Pandora AI answers. One Add can tag up to {MAX_ADD} links together. A completed AI search or a background tagging batch also counts once. Failed attempts don’t spend your allowance.</dd></div>
        <div><dt className="font-medium text-foreground">Retries</dt><dd>If tags come back unreadable, Pandora asks once more. This automatic repair is included in the original use.</dd></div>
        <div><dt className="font-medium text-foreground">Your own AI service</dt><dd>Only the AI you select in Settings runs. Your own service doesn’t use your Pandora allowance. If it runs out or can’t answer, select another AI manually; Pandora won’t switch automatically. Your provider’s own limits and charges still apply.</dd></div>
        <div><dt className="font-medium text-foreground">When your allowance runs out</dt><dd>Your allowance resets at midnight UTC. You can still save links within your library limits; they’ll be tagged in batches when AI is available again. Local filtering, manual tagging, browsing and opening links don’t spend AI uses.</dd></div>
        <div><dt className="font-medium text-foreground">Library limits</dt><dd>Keep up to 1,000 links and add up to 200 per day. Your library supports up to 1,000 tags, 10 tags per link and 5,000 manual connections. AI search has no separate per-minute limit.</dd></div>
      </dl>
    </details>}
  </div>;
}
