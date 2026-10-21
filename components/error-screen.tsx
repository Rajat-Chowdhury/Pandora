"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";

const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });

/** Shared recovery screen uses the same controls and empty-canvas mesh as the app. */
export function ErrorScreen({ code = "Something went wrong", title = "A connection broke.", message = "Try again to reconnect, or head back to your graph.", onRetry }: { code?: string; title?: string; message?: string; onRetry?: () => void }) {
  return <main className="error-screen">
    <div aria-hidden="true" className="workspace-aura workspace-empty-aura pointer-events-none absolute -z-10"><WorkspaceMesh /></div>
    <div className="error-screen-content">
      <Link href="/" aria-label="Pandora home" className="inline-block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-ring"><span aria-hidden className="brand-icon block size-14" /></Link>
      <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{code}</p>
      <h1 className="text-3xl leading-tight tracking-tight sm:text-4xl">{title}</h1>
      <p className="max-w-sm text-sm leading-6 text-muted-foreground">{message}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-3">
        {onRetry && <Button variant="brand" size="brand-lg" onClick={onRetry}>Try again</Button>}
        <Button asChild variant="brand-outline" size="brand-lg"><Link href="/app">Back to your graph</Link></Button>
      </div>
    </div>
  </main>;
}
