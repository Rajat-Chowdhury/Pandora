// What the AI reads about a page besides its title (docs/LLM_TAGGING.md §3): headings first, then the opening text.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
const decode = (s: string) => s.replace(/&(#?\w+);/g, (m, e: string) => ENTITIES[e.toLowerCase()] ?? m);
const plain = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/**
 * h1–h3 text and the start of the body text, at most `max` characters. Scripts, styles, SVG, navigation and footers are
 * dropped so the AI sees content, not menus. Regex, not a DOM: the output is only a hint for tagging.
 */
export function pageScrub(html: string, max = 1500): string {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|nav|footer|header|form|iframe)\b[\s\S]*?<\/\1\s*>/gi, " ");
  const headings = [...body.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => plain(m[1])).filter(Boolean);
  const main = body.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? body.match(/<body\b[^>]*>([\s\S]*)/i)?.[1] ?? body;
  const text = [...new Set(headings)].join(" · ") + (headings.length ? "\n" : "") + plain(main);
  return text.slice(0, max).trim();
}
