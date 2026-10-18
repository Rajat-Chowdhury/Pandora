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

/**
 * The image an OG-image generator wraps (`…/generate?imageUrl=https://cdn…`). Such generators break (CollectUI's returns
 * 502), but the image inside is usually fine, so previews fall back to it. Null when there is none.
 */
export function wrappedImage(imageUrl: string): string | null {
  try {
    const params = new URL(imageUrl).searchParams;
    for (const key of ["imageUrl", "image_url", "image", "img", "src", "url"]) {
      const inner = parseUrl(params.get(key) ?? "");
      if (inner && /^https?:$/.test(inner.protocol)) return inner.href;
    }
  } catch {}
  return null;
}

/**
 * Preview images shared by two or more different links in one add. A site that gives every page the same preview
 * (CollectUI shows each design page the category's latest post) would otherwise tag and thumbnail the wrong design.
 * shortcut: compares within one add batch only; a lone link from such a site still gets the shared image.
 */
export function repeatedImages(images: (string | null)[]): Set<string> {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const img of images) if (img) (seen.has(img) ? repeated : seen).add(img);
  return repeated;
}
