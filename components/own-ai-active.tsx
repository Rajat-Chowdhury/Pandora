import type { AiStatus } from "@/app/app/ai-actions";
import type { Provider } from "@/lib/ai";
import { AiProviderIcon } from "@/components/ai-provider-icon";
import { PROVIDER_LABEL } from "@/lib/ai-notice";

/** The explicitly selected personal service, including its failed state. */
export const activeOwnAi = (status: AiStatus | null) => (status?.connected ? status.connections.find((c) => status.selected ? c.provider === status.selected : c === status.connections[0]) ?? null : null);

const NAME: Partial<Record<Provider, string>> = { anthropic: "Claude" };

/** "Gemini is active": shown in the usage areas while your own key answers, so Pandora AI's daily uses aren't spent. */
export function OwnAiActive({ provider }: { provider: Provider }) {
  const label = PROVIDER_LABEL[provider];
  return (
    <p className="flex items-start gap-2 text-sm">
      <AiProviderIcon provider={provider} className="mt-0.5" />
      <span>
        <span className="font-medium">{NAME[provider] ?? label} is selected</span>
        <span className="block text-xs text-muted-foreground">Your Pandora AI allowance is on standby. Switch services in Settings.</span>
      </span>
    </p>
  );
}
