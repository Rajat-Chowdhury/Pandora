import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AiConnectNotice } from "@/components/ai-connect-notice";
import { avatarChoices, isAvatar } from "@/lib/avatar";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";
import { Onboarding } from "./onboarding";

export const metadata = { title: "Welcome · Pandora" };

export default function WelcomePage({ searchParams }: PageProps<"/app/welcome">) {
  return <main className="min-h-dvh"><Suspense fallback={<p role="status" className="p-6 text-sm text-muted-foreground">Loading…</p>}><Welcome searchParams={searchParams} /></Suspense></main>;
}

async function Welcome({ searchParams }: Pick<PageProps<"/app/welcome">, "searchParams">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login?next=/app/welcome");
  const [{ next, ai }, { data: profile }] = await Promise.all([
    searchParams,
    supabase.from("profiles").select("display_name,avatar,interests,onboarded_at").maybeSingle(),
  ]);
  const done = safeNext(typeof next === "string" ? next : null);
  if (profile?.onboarded_at) redirect(done);

  const meta = data.claims.user_metadata ?? {};
  const name = profile?.display_name ?? [meta.full_name, meta.name].find((n): n is string => typeof n === "string") ?? "";
  const choices = avatarChoices(8);
  if (isAvatar(profile?.avatar)) choices[0] = profile.avatar;
  const result = typeof ai === "string" ? ai : undefined;
  return <>
    <AiConnectNotice result={result} />
    {/* Back from the OpenRouter round-trip (/ai/callback → /app → here): resume on the AI step. */}
    <Onboarding email={String(data.claims.email ?? "Your account")} name={name.slice(0, 60)} choices={choices} interests={profile?.interests ?? []} startStep={result && profile?.display_name ? 1 : 0} next={done} />
  </>;
}
