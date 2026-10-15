// Only same-site relative paths; blocks open redirects like `//evil.com` or `https://…`.
export function safeNext(next: string | null | undefined, fallback = "/app") {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
