"use server";

import { createClient } from "@/lib/supabase/server";

export type WaitlistState = { ok?: boolean; message?: string };

// shortcut: no rate limit beyond the email-unique constraint; add one if the form gets spammed
export async function joinWaitlist(_: WaitlistState, formData: FormData): Promise<WaitlistState> {
  const email = formData.get("email")?.toString().trim().toLowerCase() ?? "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
    return { message: "Enter a valid email address." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("waitlist").insert({ email });
  // 23505 = already on the list; treat as success
  if (error && error.code !== "23505") return { message: "Couldn't add you right now. Try again in a moment." };
  return { ok: true, message: "You're on the list. We'll email you when your invite is ready." };
}
