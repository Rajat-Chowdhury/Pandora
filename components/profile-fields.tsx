"use client";

import { Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { avatarChoices, avatarSrc } from "@/lib/avatar";
import { INTERESTS } from "@/app/app/welcome/interests";

export function ProfileFields({ name, avatar, choices, interests, onName, onAvatar, onChoices, onInterests, disabled = false }: {
  name: string; avatar: string; choices: string[]; interests: string[];
  onName: (value: string) => void; onAvatar: (value: string) => void;
  onChoices: (value: string[]) => void; onInterests: (value: string[]) => void; disabled?: boolean;
}) {
  return <>
    <div className="space-y-2">
      <label htmlFor="display-name" className="block text-sm">Display name</label>
      <Input id="display-name" name="displayName" value={name} onChange={e => onName(e.target.value)} maxLength={60} required autoComplete="name" disabled={disabled} className="h-12 text-base" />
    </div>
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="text-sm">Profile picture</legend>
      <div className="flex items-center justify-between gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- local cached SVG avatar */}
        <img src={avatarSrc(avatar)} alt="Selected profile picture" width={64} height={64} className="size-16 rounded-2xl bg-muted" />
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => { const fresh = avatarChoices(8); onChoices(fresh); onAvatar(fresh[0]); }}><RefreshCw aria-hidden />Show others</Button>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {choices.map((choice, i) => <label key={choice} className="relative cursor-pointer rounded-xl has-checked:ring-2 has-checked:ring-foreground has-focus-visible:outline has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
          <input type="radio" name="avatar" value={choice} checked={avatar === choice} onChange={() => onAvatar(choice)} className="sr-only" aria-label={`Picture ${i + 1}`} />
          {/* eslint-disable-next-line @next/next/no-img-element -- local cached SVG avatar */}
          <img src={avatarSrc(choice)} alt="" width={80} height={80} className="aspect-square w-full rounded-xl bg-muted" />
        </label>)}
      </div>
    </fieldset>
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="text-sm">What do you collect?</legend>
      <div className="flex flex-wrap gap-2">
        {INTERESTS.map(([slug, label]) => {
          const on = interests.includes(slug);
          return <Button key={slug} type="button" variant={on ? "default" : "outline"} disabled={disabled} aria-pressed={on} onClick={() => onInterests(on ? interests.filter(s => s !== slug) : [...interests, slug])} className="min-h-10 rounded-full px-3">{on && <Check aria-hidden />}{label}</Button>;
        })}
      </div>
    </fieldset>
  </>;
}
