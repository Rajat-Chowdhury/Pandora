"use server";

import { isAvatar } from "@/lib/avatar";
import { createClient } from "@/lib/supabase/server";
import { rootColor } from "@/lib/tags";
import { cleanInterests, MAX_INTERESTS } from "./interests";

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims.sub };
}

export async function saveProfile(name: string, avatar: string): Promise<{ error?: string }> {
  const displayName = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (!displayName || displayName.length > 60) return { error: "Enter a name up to 60 characters." };
  if (!isAvatar(avatar)) return { error: "Pick a profile picture." };
  const { supabase, userId } = await signedIn();
  if (!userId) return { error: "Your session ended. Sign in again." };
  const { error } = await supabase.from("profiles").upsert({ id: userId, display_name: displayName, avatar });
  return error ? { error: "Couldn't save that. Try again." } : {};
}

/** Edit preferences without deleting or renaming any collection tags. */
export async function updateProfile(name: string, avatar: string, input: string[]): Promise<{ error?: string }> {
  const displayName = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (!displayName || displayName.length > 60) return { error: "Enter a name up to 60 characters." };
  if (!isAvatar(avatar)) return { error: "Pick a profile picture." };
  const interests = cleanInterests(input);
  if (interests.length > MAX_INTERESTS) return { error: `Choose up to ${MAX_INTERESTS} interests.` };
  const { supabase, userId } = await signedIn();
  if (!userId) return { error: "Your session ended. Sign in again." };
  const { error } = await supabase.from("profiles").upsert({ id: userId, display_name: displayName, avatar, interests });
  return error ? { error: "Couldn't save your profile. Try again." } : {};
}

/** Saves interests as empty root tags and marks onboarding done, so it never shows again. */
export async function finishOnboarding(input: string[]): Promise<{ error?: string }> {
  const interests = cleanInterests(input);
  if (interests.length > MAX_INTERESTS) return { error: `Choose up to ${MAX_INTERESTS} interests.` };
  const { supabase, userId } = await signedIn();
  if (!userId) return { error: "Your session ended. Sign in again." };
  if (interests.length) {
    // Starter tags are roots, so each gets the next root colour like any new root (D-425).
    const { count: roots } = await supabase.from("tags").select("*", { count: "exact", head: true }).not("path", "like", "%/%");
    const { error } = await supabase.from("tags").upsert(interests.map((path, i) => ({ path, color: rootColor((roots ?? 0) + i) })), { onConflict: "user_id,path", ignoreDuplicates: true });
    if (error) return { error: "Couldn't add your starter tags. Try again." };
  }
  const { error } = await supabase.from("profiles").upsert({ id: userId, interests, onboarded_at: new Date().toISOString() });
  return error ? { error: "Couldn't finish setup. Try again." } : {};
}
