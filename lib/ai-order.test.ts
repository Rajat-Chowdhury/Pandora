import { expect, test } from "vitest";
import { validAiOrder } from "./ai-order";

test("AI priority changes must be a complete permutation of owned providers", () => {
  const owned = ["gemini", "openrouter", "groq"];
  expect(validAiOrder(["groq", "gemini", "openrouter"], owned)).toBe(true);
  for (const value of [null, "groq", ["groq"], ["groq", "groq", "gemini"], ["groq", "gemini", "openai"], [1, "groq", "gemini"]]) {
    expect(validAiOrder(value, owned)).toBe(false);
  }
  expect(validAiOrder([], [])).toBe(true);
});
