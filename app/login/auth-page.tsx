import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LoginForm, type AuthMode } from "./login-form";

// Static shell prerenders; only the part that reads ?next / ?error streams in.
export function AuthPage({ title, intro, mode, footer, searchParams }: {
  title: string;
  intro?: string;
  mode: AuthMode;
  footer?: ReactNode;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm space-y-8">
        <header className="space-y-2">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <span aria-hidden="true" className="brand-icon block size-5" />Pandora
          </Link>
          <h1 className="text-4xl">{title}</h1>
          {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
        </header>
        <Suspense fallback={<LoginForm mode={mode} />}>
          <AuthContent mode={mode} searchParams={searchParams} />
        </Suspense>
        {footer && <p className="text-sm text-muted-foreground">{footer}</p>}
      </div>
    </main>
  );
}

async function AuthContent({ mode, searchParams }: { mode: AuthMode; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next, error } = await searchParams;
  return (
    <>
      {error && (
        <p role="alert" className="mb-6 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
          ✕ That sign-in didn&apos;t go through. The link may have expired. Try again.
        </p>
      )}
      <LoginForm mode={mode} next={typeof next === "string" ? next : undefined} />
    </>
  );
}
