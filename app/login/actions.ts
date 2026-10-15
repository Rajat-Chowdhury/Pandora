"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { message?: string };

async function callbackUrl(next: FormDataEntryValue | null) {
  const origin = (await headers()).get("origin");
  return `${origin}/auth/callback?next=${encodeURIComponent(safeNext(next?.toString()))}`;
}

export async function signInWithGoogle(formData: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl(formData.get("next")) },
  });
  if (error) redirect("/login?error=google");
  redirect(data.url);
}

export async function sendMagicLink(_: LoginState, formData: FormData): Promise<LoginState> {
  const email = formData.get("email")?.toString().trim() ?? "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { message: "Enter a valid email address." };

  const supabase = await createClient();
  // Invite-only (D-25): never create users from the login form.
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: await callbackUrl(formData.get("next")) },
  });
  if (error?.status === 429) return { message: "Too many attempts. Wait a minute and try again." };
  // Same reply whether or not the email is invited, so the form can't be used to probe accounts.
  return { message: `If ${email} has an invite, a sign-in link is on its way.` };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
