"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateProfile } from "@/app/app/welcome/actions";
import { ProfileFields } from "@/components/profile-fields";
import { Button } from "@/components/ui/button";
import { avatarChoices, isAvatar } from "@/lib/avatar";
import { formFeedback } from "@/lib/form-feedback";
import { PopupBody } from "@/components/ui/popup-body";

export function ProfileEditor({ name: initialName = "", avatar: initialAvatar, interests: initialInterests = [], email, onSaved }: {
  name?: string; avatar?: string; interests?: string[]; email: string; onSaved: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [choices] = useState(() => [isAvatar(initialAvatar) ? initialAvatar : "voxel-art/pandora", ...avatarChoices(7)]);
  const [avatar, setAvatar] = useState(choices[0]);
  const [interests, setInterests] = useState(initialInterests);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <form className="flex min-h-0 flex-1 flex-col" onInvalidCapture={formFeedback} onSubmit={event => {
    event.preventDefault(); setError("");
    start(async () => {
      try {
        const result = await updateProfile(name, avatar, interests);
        if (result.error) { setError(result.error); toast.error(result.error); return; }
        toast.success("Profile updated."); router.refresh(); onSaved();
      } catch { setError("Couldn't save your profile. Try again."); toast.error("Couldn't save your profile. Try again."); }
    });
  }}>
    <PopupBody className="space-y-6">
    <p className="break-all text-sm text-muted-foreground">{email}</p>
    <ProfileFields name={name} avatar={avatar} choices={choices} interests={interests} onName={setName} onAvatar={setAvatar} onInterests={setInterests} disabled={pending} />
    </PopupBody>
    <div data-popup-footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 px-6 pt-3 pb-6"><p role="status" className={error ? "basis-full text-sm text-destructive" : "sr-only"}>{error}</p><Button type="button" variant="outline" disabled={pending} onClick={onSaved}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button></div>
  </form>;
}
