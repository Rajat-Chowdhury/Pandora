"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { avatarSrc } from "@/lib/avatar";
import { INTERESTS, MAX_INTERESTS } from "@/app/app/welcome/interests";

export function ProfileFields({ name, avatar, choices, interests, onName, onAvatar, onInterests, disabled = false, onboarding = false }: {
  name: string; avatar: string; choices: string[]; interests: string[];
  onName: (value: string) => void; onAvatar: (value: string) => void;
  onInterests: (value: string[]) => void; disabled?: boolean; onboarding?: boolean;
}) {
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element -- local cached SVG avatar */}
    <img src={avatarSrc(avatar)} alt="Selected profile picture" width={160} height={160} className="mx-auto size-36 rounded-full bg-muted sm:size-40" />
    <div className="space-y-2">
      <label htmlFor="display-name" className="block text-sm">What should we call you?</label>
      <Input id="display-name" name="displayName" value={name} onChange={e => onName(e.target.value)} maxLength={60} required autoComplete="name" disabled={disabled} className="h-12 text-base" />
    </div>
    <fieldset disabled={disabled} className="min-w-0 space-y-3">
      <legend className="text-sm">Choose your avatar</legend>
      <div className="flex flex-wrap gap-3 p-1">
        {choices.map((choice, i) => <label key={choice} className="relative size-14 shrink-0 cursor-pointer rounded-full has-checked:ring-2 has-checked:ring-foreground has-focus-visible:outline has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
          <input type="radio" name="avatar" value={choice} checked={avatar === choice} onChange={() => onAvatar(choice)} className="sr-only" aria-label={`Picture ${i + 1}`} />
          {/* eslint-disable-next-line @next/next/no-img-element -- local cached SVG avatar */}
          <img src={avatarSrc(choice)} alt="" width={80} height={80} className="aspect-square w-full rounded-full bg-muted" />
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
