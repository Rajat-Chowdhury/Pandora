import type { AiReason, AiSwitch } from "./ai";

export const PROVIDER_LABEL = { openrouter: "OpenRouter", gemini: "Gemini", openai: "OpenAI", anthropic: "Anthropic", groq: "Groq" } as const;
const WHY: Record<AiReason, string> = {
  quota: "is out of credits or rate-limited",
  unavailable: "isn't responding",
  auth: "rejected its key",
  model: "can't use its model",
  not_connected: "isn't connected",
};

/** "Gemini is out of credits or rate-limited." (D-185, D-186) */
export const switchReason = (s: AiSwitch) => `${PROVIDER_LABEL[s.from]} ${WHY[s.reason]}.`;

export const AI_SWITCH_EVENT = "pandora:ai-switch";

/** Any AI result that switched providers tells the workspace, which shows it above the search box. */
export function announceAiSwitch(res: unknown) {
  const switched = (res as { switched?: AiSwitch } | null)?.switched;
  if (switched && typeof window !== "undefined") window.dispatchEvent(new CustomEvent<AiSwitch>(AI_SWITCH_EVENT, { detail: switched }));
}
