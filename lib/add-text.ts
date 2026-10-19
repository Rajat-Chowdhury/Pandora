import { slugifyTagPath } from "./tags";
import { normalizeUrl, parseUrl } from "./url";

// A token that is clearly meant as a link: has a scheme or www., or looks like host.tld[/path] ("magicui.design").
const LINKISH = /^(https?:\/\/|www\.)|^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i;
const TRAILING = /[),.;:!?"'”’»\]]+$/;
const LEADING = /^[("'“‘«[]+/;

/**
 * The Add pill's natural language (D-121): every link in what you typed, in order and without duplicates, and the rest
 * of the sentence as context ("two scroll effects for the portfolio"), which guides the AI's tags and becomes the note.
 */
export function parseAddText(text: string): { urls: string[]; context: string; tags: string[] } {
  const urls: string[] = [];
  const words: string[] = [];
  const tags: string[] = [];
  for (const token of text.split(/\s+/).filter(Boolean)) {
    const bare = token.replace(LEADING, "").replace(TRAILING, "");
    const url = LINKISH.test(bare) ? parseUrl(bare) : null;
    if (url) {
      if (!urls.includes(url.href)) urls.push(url.href);
    } else if (/^#[\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*$/u.test(bare)) {
      const tag = slugifyTagPath(bare.slice(1));
      if (tag && !tags.includes(tag)) tags.push(tag);
    } else words.push(token);
  }
  const context = words
    .join(" ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/^[\s,.;:–—-]+|[\s,;:–—-]+$/g, "")
    .trim();
  return { urls, context: context.slice(0, 500), tags };
}

/**
 * Before anything is fetched or sent to the AI (D-141): which of these links are already in your library, compared the
 * way the database's duplicate check does (normalizeUrl: no tracking params, no www., twitter = x). Order is kept.
 */
export function splitKnown<T extends { url: string }>(urls: string[], library: T[]) {
  const have = new Map(library.flatMap((i) => {
    const u = parseUrl(i.url);
    return u ? [[normalizeUrl(u), i] as const] : [];
  }));
  const fresh: string[] = [];
  const known: T[] = [];
  for (const raw of urls) {
    const u = parseUrl(raw);
    const hit = u && have.get(normalizeUrl(u));
    if (hit) known.push(hit);
    else fresh.push(raw);
  }
  return { fresh, known };
}

/**
 * The `#tag` being typed at the caret, Twitter-style (D-180): where it starts and what follows the `#`. Null when the
 * caret isn't at the end of a `#word`, so Enter keeps submitting and Tab keeps moving focus.
 */
export function hashtagAt(text: string, caret: number): { start: number; query: string } | null {
  const m = /(?:^|\s)#([\p{L}\p{N}_/-]*)$/u.exec(text.slice(0, caret));
  if (!m || /^[\p{L}\p{N}_/-]/u.test(text.slice(caret))) return null; // caret in the middle of a word
  return { start: caret - m[1].length - 1, query: m[1] };
}

/** `text` with the `#tag` from `start` to `caret` taken out, and where the caret goes. */
export function dropHashtag(text: string, start: number, caret: number) {
  const before = text.slice(0, start).replace(/[ \t]+$/, "");
  const after = text.slice(caret).replace(/^[ \t]+/, "");
  const joined = before && after && !/\s$/.test(before) ? `${before} ${after}` : before + after;
  return { text: joined, caret: before.length + (before && after ? 1 : 0) };
}
