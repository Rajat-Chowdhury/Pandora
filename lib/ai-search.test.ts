import { expect, test } from "vitest";
import { parseSearch, searchPrompt } from "./ai-search";

test("the library goes in as numbered lines with tags, site, date and a short description", () => {
  const prompt = searchPrompt("dark landing pages", [
    { title: "Night launch site", tags: ["pages/landing", "visual/dark-mode"], host: "Collect UI", added: "2026-10-12T10:00:00Z", description: "A   dark hero" },
    { title: "Pricing", tags: [], host: "x.com" },
  ], "2026-10-18");
  expect(prompt).toContain('Request: "dark landing pages"');
  expect(prompt).toContain("0. Night launch site | tags: pages/landing, visual/dark-mode | Collect UI | saved 2026-10-12 | A dark hero");
  expect(prompt).toContain("1. Pricing | tags: none | x.com");
});

test("only real link numbers come back, in the model's order, without duplicates", () => {
  expect(parseSearch('```json\n{"matches": [3, "1", 3, 9, -1, 1.5], "reading": "Dark landing pages"}\n```', 5)).toEqual({ matches: [3, 1], reading: "Dark landing pages" });
  expect(parseSearch('{"matches": []}', 5)).toEqual({ matches: [], reading: "" });
  expect(parseSearch("I found three!", 5)).toBeNull();
  expect(parseSearch('{"matches": "3"}', 5)).toBeNull();
});

test("each link's look and colour names reach the AI", () => {
  const prompt = searchPrompt("blue mesh gradient landing", [{ title: "Launch", tags: [], host: "x.com", visual: "Landing hero with a blue mesh gradient", colours: ["blue", "white"] }], "2026-10-25");
  expect(prompt).toContain("0. Launch | tags: none | x.com | looks: Landing hero with a blue mesh gradient | colours: blue, white");
});
