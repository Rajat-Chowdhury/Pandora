"use client";

import Link from "next/link";
import { Check, X } from "lucide-react";
import { useFormStatus } from "react-dom";
import { AuthGlow } from "@/app/login/auth-glow";
import { Button } from "@/components/ui/button";
import type { AppLabel } from "@/lib/mcp-auth";
import type { ReactNode } from "react";
import "@/app/login/auth.css";

export function ConnectShell({ title, children }: { title: string; children: ReactNode }) {
  return <main className="auth-page">
    <AuthGlow />
    <div className="auth-content">
      <header className="auth-header">
        <Link href="/" aria-label="Pandora home" className="auth-brand"><span aria-hidden="true" className="brand-icon block size-12" /></Link>
        <h1 className="[overflow-wrap:anywhere]">{title}</h1>
      </header>
      {children}
    </div>
  </main>;
}

export type ConsentRequest = { app: AppLabel; canWrite: boolean; email?: string; /** Where the answer goes; null for an app on this computer. */ returnHost: string | null };

function Point({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  const Icon = allowed ? Check : X;
  return <li className="flex gap-3"><Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${allowed ? "text-ink" : "text-ink-muted"}`} /><span className={allowed ? undefined : "text-ink-muted"}>{children}</span></li>;
}

function Answers() {
  const { pending } = useFormStatus();
  return <div className="mt-6 grid gap-3">
    <Button type="submit" name="answer" value="allow" variant="brand" size="brand-lg" className="w-full" disabled={pending}>{pending ? "One moment…" : "Allow"}</Button>
    <Button type="submit" name="answer" value="cancel" variant="brand-outline" size="brand-lg" className="w-full" disabled={pending}>Cancel</Button>
  </div>;
}

/** Asks before an app gets access (D-443). The app picks its own name, so its web address is always shown beside it. */
export function Consent({ app, canWrite, email, returnHost, action, query }: ConsentRequest & { action: (form: FormData) => Promise<void>; query: string }) {
  return <ConnectShell title={`Connect ${app.name}?`}>
    <p className="-mt-6 text-sm leading-relaxed text-ink-muted [overflow-wrap:anywhere]"><strong className="font-medium text-ink">{app.host}</strong> wants to use your Pandora library{email && <> as <strong className="font-medium text-ink">{email}</strong></>}.</p>
    <div className="mt-6 space-y-5 rounded-xl border bg-surface p-4 text-sm leading-relaxed">
      <section aria-labelledby="connect-can"><h2 id="connect-can" className="mb-2 font-sans text-sm font-medium tracking-normal">It can</h2>
        <ul className="space-y-2">
          <Point allowed>See your saved links, with their pictures, notes and tags</Point>
          {canWrite && <Point allowed>Save links, and change tags and favourites</Point>}
          {canWrite && <Point allowed>Check for dead links and delete them</Point>}
        </ul>
      </section>
      <section aria-labelledby="connect-cannot"><h2 id="connect-cannot" className="mb-2 font-sans text-sm font-medium tracking-normal">It can’t</h2>
        <ul className="space-y-2">
          <Point allowed={false}>{canWrite ? "Delete links that still work" : "Change or delete links"}</Point>
          <Point allowed={false}>See your email</Point>
        </ul>
      </section>
    </div>
    <p className="mt-4 text-xs leading-5 text-ink-muted [overflow-wrap:anywhere]">Only allow this if you started it yourself. You’ll go back to {returnHost ?? "an app on this computer"}. You can disconnect it any time in Settings.</p>
    <form action={action}><input type="hidden" name="query" value={query} /><Answers /></form>
  </ConnectShell>;
}

export function ConsentProblem() {
  return <ConnectShell title="Nothing was connected">
    <p role="alert" className="-mt-6 text-sm leading-relaxed text-ink-muted">This request has expired or isn’t valid. Go back to your AI app and connect Pandora again.</p>
    <Button asChild variant="brand-outline" size="brand-lg" className="mt-6 w-full"><Link href="/app">Open Pandora</Link></Button>
  </ConnectShell>;
}
