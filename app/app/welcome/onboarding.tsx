"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProfileFields } from "@/components/profile-fields";
import { PopupBody } from "@/components/ui/popup-body";
import type { AccountIdentity } from "@/lib/auth-entry";
import { AuthGlow } from "@/app/login/auth-glow";
import { WorkspaceLoader } from "@/components/workspace-loader";
import { formFeedback } from "@/lib/form-feedback";
import { finishOnboarding, saveProfile } from "./actions";

/** One personalisation screen; Pandora AI is included rather than a connection step. */
export function Onboarding({ identity, name: savedName, avatar: savedAvatar, choices: initialChoices, interests: savedInterests, next }: {
  identity?: AccountIdentity; name: string; avatar?: string; choices: string[]; interests: string[]; next: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(savedName);
  const [choices] = useState(initialChoices);
  const [avatar, setAvatar] = useState(savedAvatar ?? initialChoices[0]);
  const [interests, setInterests] = useState(savedInterests);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const busy = pending || leaving;
  if (busy) return <div className="relative isolate min-h-dvh w-full overflow-clip">
    <AuthGlow />
    <WorkspaceLoader />
  </div>;
  return <div className="relative isolate flex h-dvh min-h-0 w-full flex-col overflow-hidden">
    <AuthGlow />
    <header className="mx-auto flex w-full max-w-xl shrink-0 items-center justify-between px-4 pt-3 sm:px-6" style={{ paddingTop: "max(12px, env(safe-area-inset-top))" }}>
      <Link href="/" aria-label="Pandora home" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><span aria-hidden className="brand-icon size-6" />Pandora</Link>
    </header>
    <form className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col" onInvalidCapture={formFeedback} onSubmit={event => {
      event.preventDefault(); setError("");
      start(async () => {
        try {
          const profile = await saveProfile(name, avatar);
          if (profile.error) { setError(profile.error); toast.error(profile.error); return; }
          const setup = await finishOnboarding(interests);
          if (setup.error) { setError(setup.error); toast.error(setup.error); return; }
          setLeaving(true); router.replace(next);
        } catch { setError("Couldn't finish setup. Try again."); toast.error("Couldn't finish setup. Try again."); }
      });
    }}>
      <PopupBody data-onboarding-scroll role="region" aria-label="Personalize your profile" className="space-y-8 px-4 sm:px-6 sm:py-8 md:flex-[0_1_auto] md:pb-4">
        <div className="space-y-3"><h1 className="text-4xl sm:text-5xl">Make Pandora yours.</h1><p className="text-sm leading-6 text-muted-foreground">A name, a picture, and the ideas you collect. You can change these later in Profile.</p></div>
        <ProfileFields onboarding identity={identity} name={name} avatar={avatar} choices={choices} interests={interests} onName={setName} onAvatar={setAvatar} onInterests={setInterests} disabled={busy} />
      </PopupBody>
      <div data-onboarding-footer className="shrink-0 px-4 pt-3 sm:px-6" style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}><p role="status" className={error ? "mb-3 text-sm text-destructive" : "sr-only"}>{error}</p><Button type="submit" variant="brand" size="brand-lg" className="w-full" disabled={busy}>Open Pandora</Button></div>
    </form>
  </div>;
}
