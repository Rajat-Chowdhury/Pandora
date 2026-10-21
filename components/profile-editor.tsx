"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateProfile } from "@/app/app/welcome/actions";
import { ProfileFields } from "@/components/profile-fields";
import { Button } from "@/components/ui/button";
import { avatarChoices, isAvatar } from "@/lib/avatar";
import { formFeedback } from "@/lib/form-feedback";

export function ProfileEditor({ name: initialName = "", avatar: initialAvatar, interests: initialInterests = [], email, onSaved }: {
  name?: string; avatar?: string; interests?: string[]; email: string; onSaved: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [choices, setChoices] = useState(() => [isAvatar(initialAvatar) ? initialAvatar : "voxel-art/pandora", ...avatarChoices(7)]);
  const [avatar, setAvatar] = useState(choices[0]);
  const [interests, setInterests] = useState(initialInterests);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <form className="space-y-6 pt-2" onInvalidCapture={formFeedback} onSubmit={event => {
    event.preventDefault(); setError("");
    start(async () => {
      try {
        const result = await updateProfile(name, avatar, interests);
        if (result.error) { setError(result.error); toast.error(result.error); return; }
        toast.success("Profile updated."); router.refresh(); onSaved();
      } catch { setError("Couldn't save your profile. Try again."); toast.error("Couldn't save your profile. Try again."); }
    });
  }}>
    <p className="break-all text-sm text-muted-foreground">{email}</p>
    <ProfileFields name={name} avatar={avatar} choices={choices} interests={interests} onName={setName} onAvatar={setAvatar} onChoices={setChoices} onInterests={setInterests} disabled={pending} />
    <p className="text-xs leading-5 text-muted-foreground">Changing your interests keeps all your saved links and tags.</p>
    <div className="flex flex-wrap items-center justify-end gap-3"><p role="status" className="flex-1 text-sm text-destructive">{error}</p><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button></div>
  </form>;
}
