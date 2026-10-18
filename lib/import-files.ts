import { slugifyTagPath } from "./tags";
import { parseUrl } from "./url";

/** One link from an imported file; `tags` come from bookmark folders or a CSV column (D-148). */
export type ImportedLink = { url: string; title?: string; tags: string[] };

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/**
 * Netscape bookmark HTML (what Chrome, Firefox, Safari and Edge export). Each link gets its folder path as one nested
 * tag ("Design/Motion" → design/motion); the browser's own top folders ("Bookmarks bar", "Other bookmarks") are skipped.
 */
export function parseBookmarksHtml(html: string): ImportedLink[] {
  const SKIP = /^(bookmarks( bar| menu| toolbar)?|other bookmarks|favorites( bar)?|mobile bookmarks|imported)$/i;
  const folders: string[] = [];
  const out: ImportedLink[] = [];
  for (const m of html.matchAll(/<H3[^>]*>([\s\S]*?)<\/H3>|<A\s[^>]*HREF="([^"]+)"[^>]*>([\s\S]*?)<\/A>|<\/DL>/gi)) {
    if (m[1] !== undefined) folders.push(decode(m[1]).trim());
    else if (m[2] !== undefined) {
      const url = parseUrl(decode(m[2]));
      if (!url) continue;
      const path = slugifyTagPath(folders.filter((f) => !SKIP.test(f)).join("/"));
      out.push({ url: url.href, title: decode(m[3]).replace(/<[^>]+>/g, "").trim() || undefined, tags: path ? [path] : [] });
    } else folders.pop(); // </DL> closes the folder opened by the last <H3>
  }
  return out;
}

/** Splits one CSV line, honouring "quoted, fields" and "" escapes. */
function cells(line: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/**
 * CSV with a header: a url/link/href column (required), optional title/name and tags columns (tags separated by
 * ";", "|" or spaces). Without a recognisable header, every cell that is a link is taken.
 * shortcut: no newlines inside quoted fields; fine for exports from spreadsheets and read-later apps.
 */
export function parseCsv(text: string): ImportedLink[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const head = cells(lines[0]).map((h) => h.toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const u = col("url", "link", "href", "address");
  if (u < 0) return lines.flatMap((l) => cells(l).flatMap((c) => (parseUrl(c) ? [{ url: parseUrl(c)!.href, tags: [] }] : [])));
  const t = col("title", "name"), g = col("tags", "tag", "labels", "folder");
  return lines.slice(1).flatMap((l) => {
    const row = cells(l);
    const url = parseUrl(row[u] ?? "");
    if (!url) return [];
    const tags = g >= 0 ? (row[g] ?? "").split(/[;|\s]+/).map(slugifyTagPath).filter(Boolean) : [];
    return [{ url: url.href, title: (t >= 0 && row[t]) || undefined, tags: [...new Set(tags)] }];
  });
}

/** Picks the parser by file name or content. Duplicates within the file are dropped (first one wins). */
export function parseImportFile(name: string, text: string): ImportedLink[] {
  const links = /\.html?$/i.test(name) || /<!DOCTYPE NETSCAPE-Bookmark-file/i.test(text) ? parseBookmarksHtml(text) : parseCsv(text);
  const seen = new Set<string>();
  return links.filter((l) => !seen.has(l.url) && seen.add(l.url));
}
