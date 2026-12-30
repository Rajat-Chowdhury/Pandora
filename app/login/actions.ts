"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

/** "verify" = waiting for the emailed code; `type` says which flow sent it (D-195). */
export type AuthState = { message?: string; step?: "verify"; email?: string; type?: "signup" | "recovery"; codeError?: boolean };

const PROVIDERS = ["google", "github", "dribbble"] as const;

export async function signInWithProvider(formData: FormData) {
  const provider = PROVIDERS.find((name) => name === formData.get("provider"));
  if (!provider) redirect("/login?error=oauth");
  const next = safeNext(formData.get("next")?.toString() ?? null);
  const failed = `/login?error=oauth&next=${encodeURIComponent(next)}`;
  const { url } = await auth.api.signInSocial({
    body: { provider, callbackURL: next, errorCallbackURL: `/login?next=${encodeURIComponent(next)}`, disableRedirect: true },
    headers: await headers(),
  }).catch(() => ({ url: undefined }));
  redirect(url ?? failed);
}

// Email sign-in stays off (D-345) and has no backend since the move to Neon (D-438). The form remains reviewable at
// /tokens/auth; git history before D-438 holds the Supabase version if it ever returns.
const EMAIL_OFF: AuthState = { message: "Email sign-in isn't available. Choose Google, GitHub or Dribbble." };
export async function signInWithPassword(): Promise<AuthState> { return EMAIL_OFF; }
export async function signUp(): Promise<AuthState> { return EMAIL_OFF; }
export async function sendReset(): Promise<AuthState> { return EMAIL_OFF; }
export async function verifyCode(): Promise<AuthState> { return EMAIL_OFF; }
export async function setNewPassword(): Promise<AuthState> { return EMAIL_OFF; }

export async function signOut() {
  await auth.api.signOut({ headers: await headers() }).catch(() => { throw new Error("Couldn't sign out. Try again."); });
  redirect("/");
}
