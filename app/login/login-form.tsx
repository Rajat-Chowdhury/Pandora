"use client";

import { Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formFeedback } from "@/lib/form-feedback";
import { fillDigits } from "@/lib/otp";
import { Input } from "@/components/ui/input";
import { sendReset, setNewPassword, signInWithProvider, signInWithPassword, signUp, verifyCode, type AuthState } from "./actions";

const MODES = {
  signin: { action: signInWithPassword, submit: "Sign in", busy: "Signing in…", password: "current-password" },
  signup: { action: signUp, submit: "Create account", busy: "Creating…", password: "new-password" },
  reset: { action: sendReset, submit: "Send reset code", busy: "Sending…", password: null },
  "new-password": { action: setNewPassword, submit: "Save password", busy: "Saving…", password: "new-password" },
} as const;

export type AuthMode = keyof typeof MODES;

export function LoginForm({ mode = "signin", next, emailPassword = false, hidden }: { mode?: AuthMode; next?: string; emailPassword?: boolean; hidden?: string[] }) {
  return (mode === "signin" || mode === "signup") && !emailPassword ? <OAuthForm next={next} hidden={hidden} /> : <PasswordForm mode={mode} next={next} />;
}

function OAuthButton({ provider, label }: { provider: string; label: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending} className="workspace-add-opener glow-ring h-12 w-full rounded-full">
    {provider === "google" ? <Image src="/google.svg" alt="" aria-hidden width={20} height={20} className="absolute left-4" /> : <span aria-hidden className={`absolute left-4 size-5 mask-contain mask-center mask-no-repeat ${provider === "github" ? "mask-[url(/github.svg)] bg-ink" : "mask-[url(/dribbble.svg)] bg-[var(--color-logo-dribbble)]"}`} />}
    {pending ? "Connecting…" : `Continue with ${label}`}
  </Button>;
}

function OAuthForm({ next, hidden = [] }: { next?: string; hidden?: string[] }) {
  return <div className="auth-form auth-oauth space-y-3">
    {[["google", "Google"], ["github", "GitHub"], ["dribbble", "Dribbble"]].filter(([provider]) => !hidden.includes(provider)).map(([provider, label]) => <form key={provider} action={signInWithProvider}>
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="provider" value={provider} />
      <OAuthButton provider={provider} label={label} />
    </form>)}
  </div>;
}

function PasswordForm({ mode, next }: { mode: AuthMode; next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(MODES[mode].action, {});
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  if (state.step === "verify") return <CodeForm start={state} next={next} />;
  const { submit, busy, password } = MODES[mode];
  const social = (mode === "signin" || mode === "signup") && <div className="auth-social">
    <div aria-hidden className="flex items-center gap-3 text-xs text-ink-muted">
      <span className="h-px flex-1 bg-hairline" /> or <span className="h-px flex-1 bg-hairline" />
    </div>
    <form action={signInWithProvider}>
      <input type="hidden" name="provider" value="google" />
      <input type="hidden" name="next" value={next ?? ""} />
      <Button type="submit" className="workspace-add-opener glow-ring h-10 w-full rounded-full">
        <Image src="/google.svg" alt="" aria-hidden width={20} height={20} className="absolute left-4" />Continue with Google
      </Button>
    </form>
  </div>;

  return (
    <div className="auth-form">
      {social && <div className="auth-method-desktop">{social}</div>}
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
          {fieldErrors.email && <p id="email-error" className="text-xs text-danger">{fieldErrors.email}</p>}
        </div>}
        {password && <div className="auth-field space-y-2">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="password" className="block text-sm">{mode === "new-password" ? "New password" : "Password"}</label>
            {mode === "signin" && <Link href="/reset" className="text-xs text-ink-muted underline-offset-4 hover:text-ink hover:underline">Forgot password?</Link>}
          </div>
          <div className="relative">
            <Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete={password} spellCheck={false} required minLength={password === "new-password" ? 8 : undefined} className="h-10 pr-10" aria-describedby={`${fieldErrors.password ? "password-error " : ""}${password === "new-password" ? "password-hint " : ""}login-status`} />
            <Button type="button" variant="ghost" size="icon-sm" className="absolute inset-y-0 right-1.5 my-auto text-ink-muted hover:text-ink"
              aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} aria-controls="password" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>
          {fieldErrors.password && <p id="password-error" className="text-xs text-danger">{fieldErrors.password}</p>}
          {password === "new-password" && <p id="password-hint" className="text-xs text-ink-muted">At least 8 characters.</p>}
        </div>}
        {mode === "new-password" && <div className="auth-field space-y-2">
          <label htmlFor="confirm-password" className="block text-sm">Confirm new password</label>
          <Input id="confirm-password" name="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" spellCheck={false} required minLength={8} className="h-10" aria-describedby={fieldErrors.confirmPassword ? "confirm-password-error login-status" : "login-status"} />
          {fieldErrors.confirmPassword && <p id="confirm-password-error" className="text-xs text-danger">{fieldErrors.confirmPassword}</p>}
        </div>}
        <Button type="submit" variant="brand" size="brand-lg" className="w-full" disabled={pending}>{pending ? busy : submit}</Button>
        <p id="login-status" role="status" aria-live="polite" className="min-h-5 text-sm text-ink-muted">{state.message}</p>
      </form>
      {social && <div className="auth-method-phone">{social}</div>}
    </div>
  );
}

const CODE_LENGTH = 6;
const RESEND_WAIT = 60;

/** Second step of sign-up and reset: the code from the email, one box per digit (D-195, D-300). */
function CodeForm({ start, next }: { start: AuthState; next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(verifyCode, start);
  const [editedState, setEditedState] = useState<AuthState | null>(null);
  const invalidCode = !!state.codeError && editedState !== state;
  useEffect(() => {
    if (state.codeError && state.message) toast.error(state.message, { id: "verification-code" });
  }, [state]);
  const [digits, setDigits] = useState<string[]>(() => Array(CODE_LENGTH).fill(""));
  const [wait, setWait] = useState(RESEND_WAIT);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const write = (index: number, text: string) => {
    setEditedState(state);
    const filled = fillDigits(digits, index, text);
    setDigits(filled.digits);
    boxes.current[filled.focus]?.focus();
  };
  const code = digits.join("");

  return (
    <form action={action} onSubmit={event => {
      if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute("name") === "resend") setWait(RESEND_WAIT);
    }} className="auth-code-form space-y-5">
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="code" value={code} />
      <p className="text-sm leading-6 text-ink-muted">
        We sent a {CODE_LENGTH}-digit code to <span className="break-all text-ink">{state.email}</span>.
        {state.type === "recovery" ? " Enter it to choose a new password." : " Enter it to confirm your email."}
      </p>
      <fieldset className="space-y-2">
        <legend className={"mb-2 text-sm " + (invalidCode ? "text-danger" : "")}>Type in the {CODE_LENGTH}-digit code</legend>
        <div className="flex justify-between gap-2">
          {digits.map((digit, i) => <Input key={i} ref={el => { boxes.current[i] = el; }} value={digit}
            inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} maxLength={CODE_LENGTH} autoFocus={i === 0}
            aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`} aria-describedby="code-status" aria-invalid={invalidCode || undefined}
            className="h-14 w-full min-w-0 rounded-xl px-0 text-center font-mono text-xl"
            onChange={event => {
              const value = event.target.value;
              setEditedState(state);
              if (!value) setDigits(d => d.map((v, j) => j === i ? "" : v));
              else write(i, value.length > 1 ? value.replace(digit, "") : value); // boxes select on focus, so this is the new key
            }}
            onPaste={event => { event.preventDefault(); write(i, event.clipboardData.getData("text")); }}
            onFocus={event => event.target.select()}
            onKeyDown={event => {
              if (event.key === "Backspace" && !digit && i > 0) { event.preventDefault(); setEditedState(state); setDigits(d => d.map((v, j) => j === i - 1 ? "" : v)); boxes.current[i - 1]?.focus(); }
              if (event.key === "ArrowLeft" && i > 0) { event.preventDefault(); boxes.current[i - 1]?.focus(); }
              if (event.key === "ArrowRight" && i < CODE_LENGTH - 1) { event.preventDefault(); boxes.current[i + 1]?.focus(); }
            }} />)}
        </div>
      </fieldset>
      <Button type="submit" variant="brand" size="brand-lg" className="w-full" disabled={pending || code.length < CODE_LENGTH}>{pending ? "Checking…" : "Verify"}</Button>
      <p id="code-status" role="status" aria-live="polite" className={"min-h-5 text-sm " + (invalidCode ? "text-danger" : "text-ink-muted")}>{state.codeError && !invalidCode ? "" : state.message}</p>
      <p className="border-t border-hairline pt-4 text-center text-sm text-ink-muted">
        Didn&apos;t get an email?{" "}
        <Button type="submit" name="resend" value="1" variant="link" size="sm" className="h-auto p-0" formNoValidate disabled={pending || wait > 0}>
          {wait > 0 ? `Send again in ${wait}s` : "Send again"}
        </Button>
      </p>
    </form>
  );
}
