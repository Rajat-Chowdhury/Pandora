import type { Provider } from "./ai";

/** OpenRouter is the connection; its selected model identifies the company answering. */
export function modelProvider(provider: Provider, model: string | null): Provider {
  if (provider !== "openrouter") return provider;
  if (model?.startsWith("anthropic/")) return "anthropic";
  if (model?.startsWith("openai/")) return "openai";
  if (model?.startsWith("google/") && model.includes("gemini")) return "gemini";
  return provider;
}
