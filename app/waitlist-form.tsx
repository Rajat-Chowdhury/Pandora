"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { joinWaitlist, type WaitlistState } from "./waitlist";

export function WaitlistForm() {
  const [state, action, pending] = useActionState<WaitlistState, FormData>(joinWaitlist, {});

  return (
    <form id="waitlist" action={action} className="w-full max-w-md scroll-mt-24">
      <label htmlFor="waitlist-email" className="sr-only">
        Email
      </label>
      <div className="flex gap-2">
        <Input
          id="waitlist-email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          placeholder="you@studio.com"
          className="h-10"
          aria-describedby="waitlist-status"
          disabled={state.ok}
        />
        <Button type="submit" className="h-10" disabled={pending || state.ok}>
          {pending ? "Joining…" : state.ok ? "Joined" : "Join waitlist"}
        </Button>
      </div>
      <p id="waitlist-status" role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-muted-foreground">
        {state.message}
      </p>
    </form>
  );
}
