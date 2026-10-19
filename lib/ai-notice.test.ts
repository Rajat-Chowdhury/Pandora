import { expect, test } from "vitest";
import { switchReason } from "./ai-notice";

test("a provider switch reads as one plain sentence", () => {
  expect(switchReason({ from: "gemini", to: "openrouter", reason: "quota" })).toBe("Gemini is out of credits or rate-limited.");
  expect(switchReason({ from: "groq", to: "openai", reason: "unavailable" })).toBe("Groq isn't responding.");
});
