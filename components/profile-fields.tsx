"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { avatarSrc } from "@/lib/avatar";
import { INTERESTS, MAX_INTERESTS } from "@/app/app/welcome/interests";
import { AccountChip } from "@/components/account-chip";
import { SelectedAvatar } from "@/components/selected-avatar";
import type { AccountIdentity } from "@/lib/auth-entry";
import "./profile-fields.css";

export function ProfileFields({ name, avatar, choices, interests, onName, onAvatar, onInterests, disabled = false, onboarding = false, identity }: {
  name: string; avatar: string; choices: string[]; interests: string[];
  onName: (value: string) => void; onAvatar: (value: string) => void;
  onInterests: (value: string[]) => void; disabled?: boolean; onboarding?: boolean;
  identity?: AccountIdentity;
}) {
  return <>
    <div><AccountChip identity={identity} />
      <SelectedAvatar avatar={avatar} />
    </div>
    <div className="space-y-2">
      <label htmlFor="display-name" className="block text-sm">What should we call you?</label>
      <Input id="display-name" name="displayName" value={name} onChange={e => onName(e.target.value)} maxLength={60} required autoComplete="name" disabled={disabled} className="h-12 text-base" />
    </div>
    <fieldset disabled={disabled} className="profile-avatar-picker min-w-0 space-y-3">
      <legend className="text-sm">Choose your avatar</legend>
      <div className="profile-avatar-grid">
        {choices.map((choice, i) => <label key={choice} className="relative aspect-square min-w-0 cursor-pointer rounded-full has-checked:ring-2 has-checked:ring-foreground has-focus-visible:outline has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
          <input type="radio" name="avatar" value={choice} checked={avatar === choice} onChange={() => onAvatar(choice)} className="sr-only" aria-label={`Picture ${i + 1}`} />
          {/* eslint-disable-next-line @next/next/no-img-element -- local cached SVG avatar */}
          <img src={`${avatarSrc(choice)}?static=1`} alt="" width={80} height={80} className="aspect-square w-full rounded-full bg-muted" />
          {avatar === choice && <span data-avatar-selected aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center rounded-full bg-background/30 text-foreground"><Check className="size-5" strokeWidth={2.5} /></span>}
        </label>)}
      </div>
    </fieldset>
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="text-sm">What do you collect?</legend>
      <p className="text-xs leading-5 text-muted-foreground">Choose up to {MAX_INTERESTS}.{onboarding ? " Your chosen topics become starter tags." : " Changing your interests keeps all your saved links and tags."}</p>
      <div className="flex flex-wrap gap-2">
        {INTERESTS.map(([slug, label]) => {
          const on = interests.includes(slug);
          return <Button key={slug} type="button" variant={on ? "default" : "outline"} disabled={disabled || (!on && interests.length >= MAX_INTERESTS)} aria-pressed={on} onClick={() => onInterests(on ? interests.filter(s => s !== slug) : [...interests, slug])} className="min-h-10 rounded-full px-3">{on && <Check aria-hidden />}{label}</Button>;
        })}
      </div>
    </fieldset>
  </>;
}
