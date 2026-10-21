"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProfileFields } from "@/components/profile-fields";
import { formFeedback } from "@/lib/form-feedback";
import { finishOnboarding, saveProfile } from "./actions";

/** One personalisation screen; Pandora AI is included rather than a connection step. */
export function Onboarding({ email, name: savedName, choices: initialChoices, interests: savedInterests, next }: {
  email: string; name: string; choices: string[]; interests: string[]; next: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(savedName);
  const [choices, setChoices] = useState(initialChoices);
  const [avatar, setAvatar] = useState(initialChoices[0]);
  const [interests, setInterests] = useState(savedInterests);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const busy = pending || leaving;
  return <div className="mx-auto min-h-dvh w-full max-w-xl px-4 py-6 sm:px-6 sm:py-10">
    <header className="mb-10 space-y-6">
      <span className="flex items-center gap-2 text-sm"><span aria-hidden className="brand-icon size-6" />Pandora</span>
      <div className="space-y-3"><h1 className="text-4xl sm:text-5xl">Make Pandora yours.</h1><p className="text-sm leading-6 text-muted-foreground">A name, a picture, and the ideas you collect. You can change these later in Profile.</p><p className="break-all text-xs text-muted-foreground">{email}</p></div>
    </header>
    <form className="space-y-7" onInvalidCapture={formFeedback} onSubmit={event => {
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
      <ProfileFields name={name} avatar={avatar} choices={choices} interests={interests} onName={setName} onAvatar={setAvatar} onChoices={setChoices} onInterests={setInterests} disabled={busy} />
      <div className="space-y-2 rounded-xl border bg-card p-4" style={{ borderColor: "var(--workspace-blue)" }}>
        <p className="flex items-center gap-2 text-sm font-medium"><span aria-hidden className="brand-icon size-5" />AI is built in</p>
        <p className="text-sm leading-6 text-muted-foreground">Save a link and Pandora suggests its tags. Search in your own words when you need it again. No API key to set up.</p>
      </div>
      <div className="space-y-3 pb-6"><p role="status" className="text-sm text-destructive">{error}</p><Button type="submit" variant="brand" size="brand-lg" className="w-full" disabled={busy}>{busy ? "Preparing your workspace…" : "Open Pandora"}</Button><p className="text-center text-xs leading-5 text-muted-foreground">Your collection is private. Your chosen topics become starter tags.</p></div>
    </form>
  </div>;
}
