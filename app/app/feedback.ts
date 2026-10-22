"use server";

import { createClient } from "@/lib/supabase/server";
import { sharedRateLimit } from "@/lib/rate-limit";

export type FeedbackState = { ok?: boolean; message?: string };

export async function submitFeedback(_: FeedbackState, formData: FormData): Promise<FeedbackState> {
  const value = formData.get("message");
  const message = typeof value === "string" ? value.trim() : "";
  if (!message || message.length > 2000) return { message: "Write between 1 and 2,000 characters." };
  try {
    const supabase = await createClient();
    const { data, error: authError } = await supabase.auth.getClaims();
    const userId = data?.claims.sub;
    if (authError || !userId) return { message: "Sign in to send feedback." };
    if (!await sharedRateLimit(supabase, `feedback:${userId}`, 5, 60_000)) return { message: "Please wait a minute before sending more feedback." };
    const { error } = await supabase.from("feedback").insert({ user_id: userId, message });
    if (error) return { message: "Couldn't save your feedback. Please try again." };
    return { ok: true, message: "Thanks—your feedback has been saved." };
  } catch {
    return { message: "Couldn't save your feedback. Please try again." };
  }
}
