"use client"; // replaces the root layout when even it fails, so it brings its own <html> and <body>

import "./globals.css";

/** Last-resort error page (Phase 6). Kept dependency-free: the layout, fonts and providers may be what broke. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col items-center justify-center gap-6 bg-background px-6 text-center text-foreground">
        <pre aria-hidden className="font-mono text-sm leading-6 text-muted-foreground">{"  ·    ·\n· ◇ ─╳─ ◇ ·\n   ·   ·"}</pre>
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">500{error.digest ? ` · ${error.digest}` : ""}</p>
        <h1 className="text-2xl">Pandora hit an error.</h1>
        <p className="text-sm text-muted-foreground">Nothing you saved is lost.</p>
        <button type="button" onClick={() => retry()} className="rounded-full border px-4 py-2 text-sm">
          Try again
        </button>
      </body>
    </html>
  );
}
