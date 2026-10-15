import Link from "next/link";

// Placeholder until the landing page in Phase 1/5.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-muted-foreground">Phase 0 · foundations</p>
      <h1 className="text-5xl">DesignKit</h1>
      <p className="max-w-sm text-sm text-muted-foreground">A graph of your design inspirations.</p>
      <Link href="/tokens" className="text-sm underline underline-offset-4">
        View tokens
      </Link>
    </main>
  );
}
