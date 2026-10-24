"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { GOOGLE_COOKIE, googleAuthUrl, googleSecrets } from "@/lib/google-oauth";
import { isPwned } from "@/lib/pwned";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";
import { resetAccountExists } from "@/lib/reset-account";
import { rateLimit } from "@/lib/rate-limit";

/** "verify" = waiting for the emailed code; `type` says which flow sent it (D-195). */
export type AuthState = { message?: string; step?: "verify"; email?: string; type?: "signup" | "recovery"; codeError?: boolean };

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const field = (formData: FormData, name: string) => formData.get(name)?.toString() ?? "";
const emailOf = (formData: FormData) => field(formData, "email").trim().toLowerCase().slice(0, 254);
// Supabase hashes with bcrypt, which reads at most 72 bytes.
const passwordProblem = (password: string) =>
  password.length < 8 ? "Use at least 8 characters." : new TextEncoder().encode(password).length > 72 ? "Use 72 characters or fewer." : null;
const LEAKED = "That password has appeared in a data breach. Choose a different one.";
const tooMany = (error: { status?: number } | null) => error?.status === 429;

async function callbackUrl(next: string) {
  const origin = (await headers()).get("origin");
  return `${origin}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;
}

export async function signInWithGoogle(formData: FormData) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (clientId && process.env.GOOGLE_CLIENT_SECRET) {
    // Google returns to Pandora's own address, so its account chooser names Pandora (D-287).
    const secrets = googleSecrets();
    const secure = process.env.NODE_ENV === "production";
    (await cookies()).set(GOOGLE_COOKIE, JSON.stringify({ ...secrets, next: safeNext(field(formData, "next")) }), {
      httpOnly: true, secure, sameSite: "lax", path: "/auth/google", maxAge: 600,
    });
    redirect(googleAuthUrl(clientId, `${(await headers()).get("origin")}/auth/google`, secrets));
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl(field(formData, "next")), queryParams: { prompt: "select_account" } },
  });
  if (error) redirect("/login?error=google");
  redirect(data.url);
}

export async function signInWithProvider(formData: FormData) {
  const provider = field(formData, "provider");
  if (provider !== "github" && provider !== "custom:dribbble") redirect("/login?error=oauth");
  const next = safeNext(field(formData, "next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: await callbackUrl(next), scopes: provider === "github" ? "read:user user:email" : "public" },
  });
  if (error || !data.url) redirect(`/login?error=oauth&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

export async function signInWithPassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = emailOf(formData);
  const password = field(formData, "password");
  if (!EMAIL.test(email) || !password) return { message: "Enter your email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") {
    await supabase.auth.resend({ type: "signup", email });
    return { step: "verify", type: "signup", email, message: "Confirm your email first. We sent a new code." };
  }
  if (tooMany(error)) return { message: "Too many attempts. Wait a minute and try again." };
  if (error) return { message: "That email and password don't match." };
  redirect(safeNext(field(formData, "next")));
}

export async function signUp(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = emailOf(formData);
  const password = field(formData, "password");
  if (!EMAIL.test(email)) return { message: "Enter a valid email address." };
  const weak = passwordProblem(password);
  if (weak) return { message: weak };
  if (await isPwned(password)) return { message: LEAKED };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: await callbackUrl(field(formData, "next")) } });
  if (tooMany(error)) return { message: "Too many attempts. Wait a minute and try again." };
  if (error?.code === "weak_password") return { message: "Choose a stronger password." };
  if (error) return { message: "Couldn't create the account. Try again in a moment." };
  // Supabase answers the same for an existing account (and sends nothing), so the form can't probe accounts (D-31).
  return { step: "verify", type: "signup", email };
}

export async function sendReset(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = emailOf(formData);
  if (!EMAIL.test(email)) return { message: "Enter a valid email address." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!rateLimit(`reset-ip:${ip}`, 10, 60_000) || !rateLimit(`reset-email:${email}`, 5, 3_600_000)) return { message: "Too many attempts. Wait a while before trying again." };
  try {
    if (await resetAccountExists(email) === false) return { message: "No account exists with this email. Create an account first." };
  } catch {
    return { message: "Password reset is temporarily unavailable. Please try again later." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: await callbackUrl("/reset/new") });
  if (tooMany(error)) return { message: "Too many attempts. Wait a minute and try again." };
  if (error) return { message: "Couldn't send a reset code. Try again in a moment." };
  return { step: "verify", type: "recovery", email };
}

export async function verifyCode(state: AuthState, formData: FormData): Promise<AuthState> {
  if (formData.get("resend")) return resendCode({ ...state, codeError: false });
  const token = field(formData, "code").replace(/\s/g, "");
  if (!state.email || !EMAIL.test(state.email) || (state.type !== "signup" && state.type !== "recovery")) return { message: "Start again." };
  if (!/^\d{6,10}$/.test(token)) return { ...state, codeError: true, message: "Enter the code from the email." };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: state.email, token, type: state.type });
  if (tooMany(error)) return { ...state, message: "Too many attempts. Wait a minute and try again." };
  if (error) return { ...state, codeError: true, message: "That code didn't work. Check it, or send a new one." };
  redirect(state.type === "recovery" ? "/reset/new" : safeNext(field(formData, "next")));
}

async function resendCode(state: AuthState): Promise<AuthState> {
  if (!state.email || !EMAIL.test(state.email) || (state.type !== "signup" && state.type !== "recovery")) return { message: "Start again." };
  if (state.type === "recovery") {
    const form = new FormData();
    form.set("email", state.email);
    const result = await sendReset({}, form);
    return result.step === "verify" ? { ...result, message: "We sent a new code." } : { ...state, message: result.message };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: state.email });
  return { ...state, message: tooMany(error) ? "Wait a minute before asking for another code." : error ? "Couldn't send a new code. Try again." : "We sent a new code." };
}

export async function setNewPassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const password = field(formData, "password");
  if (password !== field(formData, "confirmPassword")) return { message: "Passwords don't match. Enter the same password in both fields." };
  const weak = passwordProblem(password);
  if (weak) return { message: weak };
  if (await isPwned(password)) return { message: LEAKED };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { message: "Choose a password you haven't used here before." };
  if (error) return { message: "Couldn't save it. Ask for a new reset code and try again." };
  redirect("/app");
}

export async function signOut() {
  const supabase = await createClient();
  const {error}=await supabase.auth.signOut();
  if(error)throw new Error("Couldn't sign out. Try again.");
  redirect("/");
}
