"use client";

import { Check, RefreshCw, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { AiSettings } from "@/components/ai-settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { avatarChoices, avatarSrc } from "@/lib/avatar";
import { finishOnboarding, saveProfile } from "./actions";
import { INTERESTS } from "./interests";

const STEPS = ["You", "AI", "Interests", "Done"];

/** First run (D-196): one calm, full-screen question per step. */
export function Onboarding({ email, name: savedName, choices: initialChoices, interests: savedInterests, startStep, next }: {
  email: string; name: string; choices: string[]; interests: string[]; startStep: number; next: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(startStep);
  const [name, setName] = useState(savedName);
  const [choices, setChoices] = useState(initialChoices);
  const [avatar, setAvatar] = useState(initialChoices[0]);
  const [interests, setInterests] = useState(savedInterests);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(startStep);

  // Each step moves focus to its question, so keyboard and screen reader users start at the top.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    heading.current?.focus();
  }, [step]);

  function run(action: () => Promise<{ error?: string }>, then: () => void) {
    setError("");
    startTransition(async () => {
      const { error } = await action();
      if (error) setError(error); else then();
    });
  }

  async function share() {
    const data = { title: "Pandora", text: "A home for your design inspiration.", url: location.origin };
    if (navigator.share) return navigator.share(data).catch(() => {});
    await navigator.clipboard.writeText(data.url).then(() => toast.success("Link copied."), () => toast.error("Couldn't copy the link."));
  }

  function advance() {
    if (step === 0) run(() => saveProfile(name, avatar), () => setStep(1));
    else if (step === 1) setStep(2);
    else if (step === 2) run(() => finishOnboarding(interests), () => setStep(3));
    else router.push(next);
  }

  // The AI step holds Settings' own form, and forms can't nest.
  const Step = step === 1 ? "div" : "form";
  const question = "text-4xl leading-tight outline-none sm:text-5xl";
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm text-muted-foreground"><span aria-hidden="true" className="brand-icon block size-5" />Pandora</span>
        <ol aria-label={`Step ${step + 1} of ${STEPS.length}`} className="flex gap-1.5">
          {STEPS.map((label, i) => <li key={label} aria-current={i === step ? "step" : undefined} className={`h-1.5 rounded-full transition-all duration-500 motion-reduce:transition-none ${i === step ? "w-6 bg-foreground" : i < step ? "w-1.5 bg-foreground/60" : "w-1.5 bg-foreground/20"}`}><span className="sr-only">{label}</span></li>)}
        </ol>
      </header>

      <Step key={step} className="flex flex-1 flex-col justify-center gap-8 py-10 animate-in fade-in slide-in-from-bottom-2 duration-500 motion-reduce:animate-none"
        onSubmit={(event) => { event.preventDefault(); advance(); }}>
        {step === 0 && <>
          <div className="flex flex-col items-center gap-5 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny cached SVG from our own route */}
            <img src={avatarSrc(avatar)} alt="" width={112} height={112} className="size-28 rounded-[2rem] bg-muted" />
            <h1 ref={heading} tabIndex={-1} className={question}>What should we call you?</h1>
          </div>
          <div className="space-y-2">
            <label htmlFor="display-name" className="block text-sm">Name</label>
            <Input id="display-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="name" autoFocus={startStep === 0} className="h-12 text-base" />
          </div>
          <fieldset className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <legend className="text-sm">Profile picture</legend>
              <Button type="button" variant="ghost" size="sm" onClick={() => { const fresh = avatarChoices(8); setChoices(fresh); setAvatar(fresh[0]); }}><RefreshCw aria-hidden="true" />Show others</Button>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {choices.map((choice, i) => <label key={choice} className="relative cursor-pointer rounded-2xl has-checked:ring-2 has-checked:ring-foreground has-focus-visible:outline has-focus-visible:outline-1 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground/65">
                <input type="radio" name="avatar" value={choice} checked={avatar === choice} onChange={() => setAvatar(choice)} className="sr-only" aria-label={`Picture ${i + 1}`} />
                {/* eslint-disable-next-line @next/next/no-img-element -- tiny cached SVG from our own route */}
                <img src={avatarSrc(choice)} alt="" width={96} height={96} className="aspect-square w-full rounded-2xl bg-muted" />
              </label>)}
            </div>
          </fieldset>
        </>}

        {step === 1 && <>
          <div className="space-y-3">
            <h1 ref={heading} tabIndex={-1} className={question}>Bring your own AI</h1>
            <p className="text-muted-foreground">Connect a provider to tag links and search by meaning. Saving and manual tags work without it, and you can do this later in Settings.</p>
          </div>
          <AiSettings account={email} />
        </>}

        {step === 2 && <>
          <div className="space-y-3">
            <h1 ref={heading} tabIndex={-1} className={question}>What do you collect?</h1>
            <p className="text-muted-foreground">Each one becomes a tag, ready for your first links.</p>
          </div>
          <div role="group" aria-label="Interests" className="flex flex-wrap gap-2">
            {INTERESTS.map(([slug, label]) => {
              const on = interests.includes(slug);
              return <Button key={slug} type="button" variant={on ? "default" : "outline"} aria-pressed={on} onClick={() => setInterests(on ? interests.filter((s) => s !== slug) : [...interests, slug])}
                className="h-10 rounded-full px-4">
                {on && <Check aria-hidden="true" />}{label}
              </Button>;
            })}
          </div>
        </>}

        {step === 3 && <div className="flex flex-col items-center gap-5 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny cached SVG from our own route */}
          <img src={avatarSrc(avatar)} alt="" width={112} height={112} className="size-28 rounded-[2rem] bg-muted" />
          <h1 ref={heading} tabIndex={-1} className={question}>You&apos;re in, {name.trim().split(" ")[0]}.</h1>
          <p className="max-w-sm text-muted-foreground">If Pandora earns a place in your day, pass it to a designer friend.</p>
          <Button type="button" variant="outline" className="h-10 rounded-full px-5" onClick={share}><Share2 aria-hidden="true" />Share Pandora</Button>
        </div>}

        <div className="space-y-3">
          <p role="status" aria-live="polite" className="min-h-5 text-sm text-destructive">{error}</p>
          <div className={`flex items-center gap-3 ${step === 3 ? "justify-center" : "justify-between"}`}>
            {step > 0 && step < 3 ? <Button type="button" variant="ghost" className="h-11" onClick={() => setStep(step - 1)} disabled={pending}>Back</Button> : step === 0 && <span />}
            <div className="flex gap-2">
              {(step === 1 || step === 2) && <Button type="button" variant="ghost" className="h-11" disabled={pending}
                onClick={step === 1 ? advance : () => run(() => finishOnboarding([]), () => { setInterests([]); setStep(3); })}>Skip</Button>}
              <Button type={step === 1 ? "button" : "submit"} onClick={step === 1 ? advance : undefined} className="h-11 rounded-full px-6" disabled={pending}>{pending ? "Saving…" : step === 3 ? "Open Pandora" : "Continue"}</Button>
            </div>
          </div>
        </div>
      </Step>
    </div>
  );
}
