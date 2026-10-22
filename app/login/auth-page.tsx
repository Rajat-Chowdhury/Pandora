import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LoginForm, type AuthMode } from "./login-form";
import { AuthGlow } from "./auth-glow";
import "./auth.css";

// Static shell prerenders; only the part that reads ?next / ?error streams in.
export function AuthPage({ title, intro, mode, footer, searchParams }: {
  title: string;
  intro?: string;
  mode: AuthMode;
  footer?: ReactNode;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <main className="auth-page">
      <AuthGlow />
      <div className="auth-content">
        <header className="auth-header">
          <Link href="/" aria-label="Pandora home" className="auth-brand">
            <span aria-hidden="true" className="brand-icon block size-12" />
          </Link>
          <h1>{title}</h1>
          {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
        </header>
        <Suspense fallback={<p role="status" className="auth-form text-sm text-muted-foreground">Loading sign-in options…</p>}>
          <AuthContent mode={mode} searchParams={searchParams} />
        </Suspense>
        {footer && <p className="auth-footer">{footer}</p>}
      </div>
    </main>
  );
}

async function AuthContent({ mode, searchParams }: { mode: AuthMode; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next, error } = await searchParams;
  return (
    <>
      {error && (
        <p role="alert" className="auth-alert mb-6 rounded-xl border border-destructive/30 p-4 text-sm leading-6 text-destructive" style={{ backdropFilter: "var(--surface-glass-filter)", WebkitBackdropFilter: "var(--surface-glass-filter)" }}>
          ✕ That sign-in didn&apos;t go through. Please choose your account and try again.
        </p>
      )}
      <LoginForm key={mode} mode={mode} next={typeof next === "string" ? next : undefined} />
      {(mode === "signin" || mode === "signup") && <p className="auth-footer">
        {mode === "signin" ? "New to Pandora? " : "Already have an account? "}
        <Link replace href={`${mode === "signin" ? "/signup" : "/login"}${typeof next === "string" ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-foreground underline underline-offset-4">
          {mode === "signin" ? "Create an account" : "Sign in"}
        </Link>
      </p>}
    </>
  );
}
