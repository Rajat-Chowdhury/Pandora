// Tracking params that never change what a page is.
const TRACKING = /^(utm_.*|fbclid|gclid|dclid|mc_cid|mc_eid|igsh|igshid|si|ref_src|ref_url)$/i;
const X_SHARE = /^(s|t)$/i; // X share junk; elsewhere `s`/`t` mean search / timestamp
const ALIASES: Record<string, string> = { "twitter.com": "x.com", "mobile.twitter.com": "x.com", "m.youtube.com": "youtube.com" };

/** Parses user input into an http(s) URL; adds https:// when the scheme is missing. Null when invalid. */
export function parseUrl(input: string): URL | null {
  const raw = input.trim();
  if (!raw || /\s/.test(raw)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

/** Key for duplicate detection: same page → same string, regardless of tracking junk or `www.`. */
export function normalizeUrl(url: URL): string {
  const raw = url.hostname.toLowerCase().replace(/^www\./, "");
  const host = ALIASES[raw] ?? raw;
  const params = [...url.searchParams]
    .filter(([k]) => !TRACKING.test(k) && !(host === "x.com" && X_SHARE.test(k)))
    .sort(([a], [b]) => a.localeCompare(b));
  const query = params.length ? `?${new URLSearchParams(params)}` : "";
  const path = url.pathname.replace(/\/+$/, "");
  return `${host}${path}${query}`;
}

/** Pulls the first http(s) URL out of shared text, e.g. "Look at this https://x.com/a/status/1". */
export function findUrl(text: string): string | null {
  return text.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? null;
}
