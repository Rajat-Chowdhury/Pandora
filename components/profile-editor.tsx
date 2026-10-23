"use client";
import { refreshWorkspace } from "@/lib/tab-sync";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateProfile } from "@/app/app/welcome/actions";
import { ProfileFields } from "@/components/profile-fields";
import { Button } from "@/components/ui/button";
import { avatarChoices, isAvatar } from "@/lib/avatar";
import { formFeedback } from "@/lib/form-feedback";
import { PopupBody } from "@/components/ui/popup-body";
import { DiscoveryPreference } from "@/components/discovery-preference";
import type { AccountIdentity } from "@/lib/auth-entry";

export function ProfileEditor({ name: initialName = "", avatar: initialAvatar, interests: initialInterests = [], onSaved, identity }: {
  name?: string; avatar?: string; interests?: string[]; onSaved: () => void;
  identity?: AccountIdentity;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [choices] = useState(() => {
    const all = avatarChoices();
    if (isAvatar(initialAvatar) && !all.includes(initialAvatar)) all[0] = initialAvatar;
    return all;
  });
  const [avatar, setAvatar] = useState(isAvatar(initialAvatar) ? initialAvatar : choices[0]);
  const [interests, setInterests] = useState(initialInterests);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <form className="flex min-h-0 flex-1 flex-col" onInvalidCapture={formFeedback} onSubmit={event => {
    event.preventDefault(); setError("");
    start(async () => {
      try {
        const result = await updateProfile(name, avatar, interests);
        if (result.error) { setError(result.error); toast.error(result.error); return; }
        toast.success("Profile updated."); refreshWorkspace(router); onSaved();
      } catch { setError("Couldn't save your profile. Try again."); toast.error("Couldn't save your profile. Try again."); }
    });
  }}>
    <PopupBody className="space-y-10">
    <ProfileFields identity={identity} name={name} avatar={avatar} choices={choices} interests={interests} onName={setName} onAvatar={setAvatar} onInterests={setInterests} disabled={pending} />
    <DiscoveryPreference />
    </PopupBody>
    <div data-popup-footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 px-6 pt-3 pb-6"><p role="status" className={error ? "basis-full text-sm text-destructive" : "sr-only"}>{error}</p><Button type="button" variant="outline" disabled={pending} onClick={onSaved}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button></div>
  </form>;
}
