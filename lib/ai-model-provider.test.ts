import { expect, test } from "vitest";
import { modelProvider } from "./ai-model-provider";

test("the selected model identifies its company without guessing unknown routes", () => {
  expect(modelProvider("openrouter", "anthropic/claude-sonnet-4")).toBe("anthropic");
  expect(modelProvider("openrouter", "openai/gpt-4.1")).toBe("openai");
  expect(modelProvider("openrouter", "google/gemini-2.5-flash")).toBe("gemini");
  expect(modelProvider("openrouter", "auto")).toBe("openrouter");
  expect(modelProvider("openrouter", null)).toBe("openrouter");
  expect(modelProvider("groq", "llama-3.3-70b-versatile")).toBe("groq");
});
