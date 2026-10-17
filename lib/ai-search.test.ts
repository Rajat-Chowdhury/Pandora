import { expect, test } from "vitest";
import { applySmartFilter, parseSmartFilter } from "./ai-search";
import type { GraphItem } from "./graph";

const tags = ["motion", "motion/scroll", "components", "components/card"];
const item = (id: string, t: string[], extra: Partial<GraphItem> = {}): GraphItem => ({ id, title: id, url: `https://${extra.host ?? "x.dev"}/${id}`, host: "x.dev", thumb: null, tags: t, ...extra });
const items = [
  item("a", ["motion/scroll"], { title: "Blue glassy scroll", added: "2026-10-10" }),
  item("b", ["components/card"], { host: "dribbble.com", title: "Glass card", added: "2026-09-01" }),
  item("c", ["components/card"], { title: "Red card", added: "2026-10-12" }),
];

test("only real tags, short words and valid dates survive", () => {
  const raw = '```json\n{"tags": ["Animation", "made-up", "components/cards"], "words": ["blue", "' + "x".repeat(40) + '"], "site": "https://www.Dribbble.com/shots", "after": "2026-10-01", "before": "last week"}\n```';
  expect(parseSmartFilter(raw, tags)).toEqual({ tags: ["motion", "components/card"], words: ["blue"], site: "dribbble.com", after: "2026-10-01" });
  expect(parseSmartFilter("no idea", tags)).toBeNull();
});

test("tags include their children; site, dates and words narrow it down", () => {
  expect([...applySmartFilter(items, { tags: ["motion"], words: [] })!]).toEqual(["a"]);
  expect([...applySmartFilter(items, { tags: ["components"], words: [], site: "dribbble.com" })!]).toEqual(["b"]);
  expect([...applySmartFilter(items, { tags: ["components/card"], words: [], after: "2026-10-01" })!]).toEqual(["c"]);
  expect([...applySmartFilter(items, { tags: [], words: ["glass"] })!].sort()).toEqual(["a", "b"]);
  expect(applySmartFilter(items, { tags: [], words: [] })).toBeNull();
});
