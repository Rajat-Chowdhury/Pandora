import type { Provider } from "@/lib/ai";
import { AI_LOGOS } from "@/lib/ai-logos";
import { PROVIDER_LABEL } from "@/lib/ai-notice";
import { cn } from "@/lib/utils";

export function AiProviderIcon({ provider, className }: { provider: Provider; className?: string }) {
  const logo = `url(${AI_LOGOS[PROVIDER_LABEL[provider]]})`;
  return <span aria-hidden data-ai-provider={provider} className={cn("inline-block size-4 shrink-0", className)} style={provider === "gemini" || provider === "anthropic" ? {
    backgroundImage: logo, backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center",
  } : {
    background: provider === "openai" || provider === "groq" ? `var(--color-logo-${provider})` : "var(--color-brand-sky)",
    maskImage: logo, maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center",
  }} />;
}
