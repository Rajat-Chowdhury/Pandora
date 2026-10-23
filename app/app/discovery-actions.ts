"use server";

import { createClient } from "@/lib/supabase/server";

export async function getDiscoveryPreference(): Promise<{ enabled: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return { enabled: false, error: "Sign in to change community discovery." };
  const { data, error } = await supabase.from("discovery_preferences").select("enabled").maybeSingle();
  return { enabled: data?.enabled ?? false, ...(error ? { error: "Community discovery isn't available yet." } : {}) };
}

export async function setDiscoveryPreference(enabled: boolean): Promise<{ error?: string }> {
  if (typeof enabled !== "boolean") return { error: "Choose whether to participate." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) return { error: "Your session ended. Sign in again." };
  const { error } = await supabase.rpc("set_discovery_preference", { p_enabled: enabled });
  return error ? { error: "Couldn't update community discovery. Try again." } : {};
}
