import { toast } from "sonner";

export const PROVIDER_LABEL = { openrouter: "OpenRouter", gemini: "Gemini", openai: "OpenAI", anthropic: "Anthropic", groq: "Groq" } as const;

/** Refresh usage and selection after each AI operation, including failures. */
export function announceAiResult(res: unknown) {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("pandora:ai-status"));
  const added = res as { added?: unknown[]; aiDown?: string } | null;
  if (added?.added?.length && added.aiDown) showManualTagHint();
}

export function showManualTagHint() {
  toast.info("Saved without AI tagging", { id: "manual-tag-help", duration: 12_000, description: "When AI is available, open the card preview → More → Retag with AI, or click its tags (Add tags if empty) and choose Retag with AI." });
}
