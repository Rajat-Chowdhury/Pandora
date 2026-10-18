"use client"; // error boundaries are Client Components

import { useEffect } from "react";

const ART = `   ·      ·
 ·   ◇ ─╳─ ◇   ·
    ·       ·`;

/** Error boundary for every route under the root layout (Phase 6): ASCII, a clear message and Try again. */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error); // shortcut: console only; wire an error reporter when the app is deployed for others
  }, [error]);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <pre aria-hidden className="font-mono text-sm leading-6 text-muted-foreground">{ART}</pre>
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Error{error.digest ? ` · ${error.digest}` : ""}</p>
        <h1 className="text-2xl sm:text-3xl">A connection broke.</h1>
        <p className="text-sm text-muted-foreground">Nothing you saved is lost. Try again, or reload the page.</p>
      </div>
      <button type="button" onClick={() => retry()} className="rounded-full border px-4 py-2 text-sm hover:bg-foreground/5">
        Try again
      </button>
    </main>
  );
}
