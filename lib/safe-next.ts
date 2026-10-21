const HOME = "https://pandora.invalid";

// Only same-site relative paths. Resolving the way a browser does catches tricks like `//evil.com`, `/\evil.com` and
// `/<tab>/evil.com` (browsers strip tabs and newlines, which turns it into `//evil.com`).
export function safeNext(next: string | null | undefined, fallback = "/app") {
  if (!next || !next.startsWith("/")) return fallback;
  try {
    const url = new URL(next, HOME);
    return url.origin === HOME && !/[\u0000-\u001f\\]/.test(next) ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}
