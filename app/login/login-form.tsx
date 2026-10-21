"use client";

import { Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { formFeedback } from "@/lib/form-feedback";
import { Input } from "@/components/ui/input";
import { sendReset, setNewPassword, signInWithGoogle, signInWithPassword, signUp, verifyCode, type AuthState } from "./actions";

const MODES = {
  signin: { action: signInWithPassword, submit: "Sign in", busy: "Signing in…", password: "current-password" },
  signup: { action: signUp, submit: "Create account", busy: "Creating…", password: "new-password" },
  reset: { action: sendReset, submit: "Send reset code", busy: "Sending…", password: null },
  "new-password": { action: setNewPassword, submit: "Save password", busy: "Saving…", password: "new-password" },
} as const;

export type AuthMode = keyof typeof MODES;

export function LoginForm({ mode = "signin", next }: { mode?: AuthMode; next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(MODES[mode].action, {});
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  if (state.step === "verify") return <CodeForm start={state} next={next} />;
  const { submit, busy, password } = MODES[mode];

  return (
    <div className="auth-form">
      <form action={action} onInvalidCapture={event => {
        const message = formFeedback(event);
        if (message && event.target instanceof HTMLInputElement) {
          const name = event.target.name;
          setFieldErrors(errors => ({ ...errors, [name]: message }));
        }
      }} onInputCapture={event => {
        if (event.target instanceof HTMLInputElement) {
          const name = event.target.name;
          setFieldErrors(errors => { if (!errors[name]) return errors; const next = { ...errors }; delete next[name]; return next; });
        }
      }} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        {mode !== "new-password" && <div className="auth-field space-y-2">
          <label htmlFor="email" className="block text-sm">Email</label>
          <Input id="email" name="email" type="email" autoComplete="email" spellCheck={false} required placeholder="you@studio.com" className="h-10" aria-describedby={fieldErrors.email ? "email-error login-status" : "login-status"} />
          {fieldErrors.email && <p id="email-error" className="text-xs text-destructive">{fieldErrors.email}</p>}
        </div>}
        {password && <div className="auth-field space-y-2">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="password" className="block text-sm">{mode === "new-password" ? "New password" : "Password"}</label>
            {mode === "signin" && <Link href="/reset" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Forgot password?</Link>}
          </div>
          <div className="relative">
            <Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete={password} spellCheck={false} required minLength={password === "new-password" ? 8 : undefined} className="h-10 pr-10" aria-describedby={`${fieldErrors.password ? "password-error " : ""}${password === "new-password" ? "password-hint " : ""}login-status`} />
            <Button type="button" variant="ghost" size="icon-sm" className="absolute inset-y-0 right-1.5 my-auto text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} aria-controls="password" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>
          {fieldErrors.password && <p id="password-error" className="text-xs text-destructive">{fieldErrors.password}</p>}
          {password === "new-password" && <p id="password-hint" className="text-xs text-muted-foreground">At least 8 characters.</p>}
        </div>}
        {mode === "new-password" && <div className="auth-field space-y-2">
          <label htmlFor="confirm-password" className="block text-sm">Confirm new password</label>
          <Input id="confirm-password" name="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" spellCheck={false} required minLength={8} className="h-10" aria-describedby={fieldErrors.confirmPassword ? "confirm-password-error login-status" : "login-status"} />
          {fieldErrors.confirmPassword && <p id="confirm-password-error" className="text-xs text-destructive">{fieldErrors.confirmPassword}</p>}
        </div>}
        <Button type="submit" variant="brand" size="brand-lg" className="w-full" disabled={pending}>{pending ? busy : submit}</Button>
        <p id="login-status" role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">{state.message}</p>
      </form>
      {(mode === "signin" || mode === "signup") && <div className="auth-social">
        <div aria-hidden className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>
        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={next ?? ""} />
          <Button type="submit" className="workspace-add-opener glow-ring h-10 w-full rounded-full">
            <Image src="/google.svg" alt="" aria-hidden width={20} height={20} className="absolute left-4" />Continue with Google
          </Button>
        </form>
      </div>}
    </div>
  );
}

/** Second step of sign-up and reset: the code from the email (D-195). */
function CodeForm({ start, next }: { start: AuthState; next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(verifyCode, start);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <p className="text-sm leading-6 text-muted-foreground">
        We sent a code to 
        <span className="break-all text-foreground">{state.email}</span>
        {state.type === "recovery" ? ". Enter it to choose a new password." : ". Enter it to confirm your email."}
      </p>
      <div className="space-y-2">
        <label htmlFor="code" className="block text-sm">Code</label>
        <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" maxLength={12} required autoFocus className="h-10 font-mono tracking-[0.2em]" aria-describedby="code-status" />
      </div>
      <Button type="submit" variant="brand" size="brand-lg" className="w-full" disabled={pending}>{pending ? "Checking…" : "Continue"}</Button>
      <div className="flex items-center justify-between gap-4">
        <p id="code-status" role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">{state.message}</p>
        <Button type="submit" name="resend" value="1" variant="ghost" size="sm" formNoValidate disabled={pending}>Send a new code</Button>
      </div>
    </form>
  );
}
