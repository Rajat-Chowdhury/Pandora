import { expect, test } from "vitest";
import { readExportRows, serializeGraph, type GraphExport } from "./export";

const graph: GraphExport = {
  version: 1, exported_at: "2026-10-16T00:00:00Z",
  items: [{ id: "item", url: "https://example.com", url_normalized: "https://example.com/", title: '=HYPERLINK("bad")', description: "<script>bad</script>", note: "a,b\n\"quoted\"", created_at: "now", site_name: null, favicon_url: null, thumb_path: null, favorite: true, visual: null, colors: null }],
  tags: [{ id: "tag", path: "motion/scroll", color: null, created_at: "now" }],
  item_tags: [{ item_id: "item", tag_id: "tag", position: 0 }],
  item_links: [{ source_id: "item", target_id: "other", created_at: "now" }],
};

test("JSON retains graph records and relationships", () => {
  expect(JSON.parse(serializeGraph(graph, "json"))).toEqual(graph);
});

test("CSV escapes quotes/newlines, neutralizes formulas and keeps all record types", () => {
  const csv = serializeGraph(graph, "csv");
  expect(csv).toContain('"\'=HYPERLINK(""bad"")"');
  expect(csv).toContain('"a,b\n""quoted"""');
  for (const type of ["item", "tag", "item_tag", "item_link"]) expect(csv).toContain(`"${type}"`);
  expect(csv).toContain("motion/scroll");
});

test("Markdown escapes HTML and retains tags and manual connections", () => {
  const md = serializeGraph(graph, "markdown");
  expect(md).toContain("&lt;script&gt;bad&lt;/script&gt;");
  expect(md).toContain("motion/scroll");
  expect(md).toContain("item ↔ other");
  expect(serializeGraph({ ...graph, items: [], tags: [], item_tags: [], item_links: [] }, "markdown")).toContain("# Pandora graph");
});

test("exports read beyond one database page and never return partial data on error", async () => {
  const calls: number[] = [];
  const rows = await readExportRows(async (from) => { calls.push(from); return { data: Array.from({ length: from === 0 ? 500 : 2 }, (_, i) => from + i), error: null }; });
  expect(rows).toHaveLength(502);
  expect(calls).toEqual([0, 500]);
  await expect(readExportRows(async () => ({ data: null, error: { message: "offline" } }))).rejects.toThrow("Unable to read graph export");
});
