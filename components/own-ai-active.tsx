import type { AiStatus } from "@/app/app/ai-actions";
import type { Provider } from "@/lib/ai";
import { AI_LOGOS } from "@/lib/ai-logos";
import { PROVIDER_LABEL } from "@/lib/ai-notice";

/** Your own AI that answers first: runAi tries working keys in your order, before Pandora AI (D-323). */
export const activeOwnAi = (status: AiStatus | null) => (status?.connected ? status.connections.find((c) => c.status === "ok") ?? null : null);

const NAME: Partial<Record<Provider, string>> = { anthropic: "Claude" };

/** "Gemini is active": shown in the usage areas while your own key answers, so Pandora AI's daily uses aren't spent. */
export function OwnAiActive({ provider }: { provider: Provider }) {
  const label = PROVIDER_LABEL[provider];
  const logo = `url(${AI_LOGOS[label]})`;
  return (
    <p className="flex items-start gap-2 text-sm">
      <span aria-hidden className="mt-0.5 size-4 shrink-0 bg-current" style={{ maskImage: logo, WebkitMaskImage: logo, maskSize: "contain", WebkitMaskSize: "contain", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat", maskPosition: "center" }} />
      <span>
        <span className="font-medium">{NAME[provider] ?? label} is active</span>
        <span className="block text-xs text-muted-foreground">Your Pandora AI limit won&apos;t be used while it works.</span>
      </span>
    </p>
  );
}
