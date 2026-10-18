import Link from "next/link";

const ART = `    ·        ·
 ·     ◇ ── ?     ·
     ╱      ·
   ·    ·        ·`;

/** 404 in the workspace's ASCII language (Phase 6). */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <pre aria-hidden className="font-mono text-sm leading-6 text-muted-foreground">{ART}</pre>
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">404</p>
        <h1 className="text-2xl sm:text-3xl">This node isn&rsquo;t in the graph.</h1>
        <p className="text-sm text-muted-foreground">The page moved, or the link was mistyped.</p>
      </div>
      <Link href="/app" className="rounded-full border px-4 py-2 text-sm hover:bg-foreground/5">
        Back to your graph
      </Link>
    </main>
  );
}
