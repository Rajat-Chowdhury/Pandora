import type { Database } from "./database.types";

type Tables = Database["public"]["Tables"];
export type GraphExport = {
  version: 1;
  exported_at: string;
  items: Omit<Tables["items"]["Row"], "user_id" | "needs_tag" | "save_source" | "health" | "checked_at">[];
  tags: Omit<Tables["tags"]["Row"], "user_id">[];
  item_tags: Tables["item_tags"]["Row"][];
  item_links: Tables["item_links"]["Row"][];
};

export async function readExportRows<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const result = await read(from, from + 499);
    if (result.error || !result.data) throw new Error("Unable to read graph export");
    rows.push(...result.data);
    if (result.data.length < 500) return rows;
  }
}

function csvCell(value: unknown) {
  let text = String(value ?? "");
  // Spreadsheet apps can execute formulas even in quoted CSV cells.
  if (/^[\s]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
  return `"${text.replaceAll('"', '""')}"`;
}

function markdown(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replace(/([\\`*_{}\[\]()#+.!|~-])/g, "\\$1");
}

export function serializeGraph(data: GraphExport, format: "json" | "csv" | "markdown") {
  if (format === "json") return JSON.stringify(data, null, 2);
  const tags = new Map(data.tags.map((tag) => [tag.id, tag.path]));
  const itemTags = new Map<string, string[]>();
  for (const link of [...data.item_tags].sort((a, b) => a.position - b.position)) {
    const list = itemTags.get(link.item_id) ?? [];
    list.push(tags.get(link.tag_id) ?? link.tag_id);
    itemTags.set(link.item_id, list);
  }
  if (format === "csv") {
    const columns = ["type", "id", "url", "title", "description", "note", "tags", "path", "color", "item_id", "tag_id", "position", "source_id", "target_id", "created_at", "site_name", "favicon_url", "thumb_path", "url_normalized", "favorite", "visual", "colors"];
    const rows: Record<string, unknown>[] = [
      ...data.items.map((item) => ({ type: "item", ...item, tags: JSON.stringify(itemTags.get(item.id) ?? []) })),
      ...data.tags.map((tag) => ({ type: "tag", ...tag })),
      ...data.item_tags.map((link) => ({ type: "item_tag", ...link })),
      ...data.item_links.map((link) => ({ type: "item_link", ...link })),
    ];
    return [columns.map(csvCell).join(","), ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(","))].join("\r\n");
  }
  return ["# Pandora graph", `Exported: ${data.exported_at}`, ...data.items.map((item) => [
    `## ${markdown(item.title ?? item.url)}`, markdown(item.url), `ID: ${item.id}`,
    `Tags: ${(itemTags.get(item.id) ?? []).map(markdown).join(", ") || "None"}`,
      ...(item.visual ? [`Visual: ${markdown(item.visual)}`] : []),
      ...(item.colors?.length ? [`Colors: ${item.colors.map(markdown).join(", ")}`] : []),
    markdown(item.description ?? ""), markdown(item.note ?? ""),
  ].join("\n\n")), "## Tag tree", ...data.tags.map((tag) => `- ${markdown(tag.path)} (${tag.id})`),
  "## Manual connections", ...data.item_links.map((link) => `- ${link.source_id} ↔ ${link.target_id}`)].join("\n\n") + "\n";
}
