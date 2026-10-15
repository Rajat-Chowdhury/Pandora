"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendMagicLink, signInWithGoogle, type LoginState } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, {});

  return (
    <div className="space-y-6">
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next ?? ""} />
        <Button type="submit" variant="outline" className="h-10 w-full">
          Continue with Google
        </Button>
      </form>

      <div aria-hidden className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.04em] text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>

      <form action={action} className="space-y-3">
        <input type="hidden" name="next" value={next ?? ""} />
        <label htmlFor="email" className="block text-sm">
          Email
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          placeholder="you@studio.com"
          className="h-10"
          aria-describedby="login-status"
        />
        <Button type="submit" className="h-10 w-full" disabled={pending}>
          {pending ? "Sending…" : "Email me a sign-in link"}
        </Button>
        <p id="login-status" role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
          {state.message}
        </p>
      </form>
    </div>
  );
}
