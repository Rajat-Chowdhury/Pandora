import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · DesignKit" };

// Static shell prerenders; only the part that reads ?next / ?error streams in.
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm space-y-8">
        <header className="space-y-2">
          <Link href="/" className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.04em] text-muted-foreground">
            <span aria-hidden="true" className="brand-icon block size-5" />DesignKit
          </Link>
          <h1 className="text-4xl">Sign in</h1>
          <p className="text-sm text-muted-foreground">DesignKit is invite-only for now.</p>
        </header>
        <Suspense fallback={<LoginForm />}>
          <LoginContent searchParams={searchParams} />
        </Suspense>
        <p className="text-sm text-muted-foreground">
          No invite yet?{" "}
          <Link href="/#waitlist" className="text-foreground underline underline-offset-4">
            Join the waitlist
          </Link>
        </p>
      </div>
    </main>
  );
}

async function LoginContent({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, error } = await searchParams;
  return (
    <>
      {error && (
        <p role="alert" className="mb-6 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
          ✕ That sign-in didn&apos;t go through. The link may have expired. Try again.
        </p>
      )}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}
