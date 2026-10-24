"use client";

import { useCallback, useEffect, useId, useRef, useState, type Ref } from "react";
import { Avatar, DropdownMenu } from "radix-ui";
import { ChevronDown, CircleHelp, Download, LogOut, MessageSquare, Settings, UserRound } from "lucide-react";
import {DropdownMenuContent,DropdownMenuItem} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {Breathe} from "@/components/ui/breathe";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import { getOpenRouterUsage, type SharedAi, type AiConnection } from "@/app/app/ai-actions";
import { loadAiStatus } from "@/lib/ai-status-cache";
import type { OpenRouterUsage } from "@/lib/openrouter-usage";
import { aiAllowance } from "@/lib/ai-usage";
import { AiProviderIcon } from "@/components/ai-provider-icon";
import { PROVIDER_LABEL } from "@/lib/ai-notice";
import { modelProvider } from "@/lib/ai-model-provider";
import { activeOwnAi } from "@/components/own-ai-active";
import { PopupBody } from "@/components/ui/popup-body";
import { toast } from "sonner";
import {unstable_rethrow} from "next/navigation";

export function ProfileMenu({ email, name, avatarUrl, signOutAction, onPanel, triggerRef, busy = false, backgroundMotion, onBackgroundMotionChange }: {
  email: string;
  name?: string;
  avatarUrl?: string;
  signOutAction?: () => Promise<void>;
  onPanel: (panel: "profile" | "settings" | "export" | "feedback" | "ai-usage") => void;
  triggerRef: Ref<HTMLButtonElement>;
  busy?: boolean;
  backgroundMotion: boolean;
  onBackgroundMotionChange: (enabled: boolean) => void;
}) {
  const [usage, setUsage] = useState<SharedAi>(null);
  const [own, setOwn] = useState<AiConnection | null>(null); // your own AI answers first (D-323)
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut,setSigningOut]=useState(false);
  const leave=async()=>{
    if(signingOut || !signOutAction)return;
    openingPanel.current=true;
    setSigningOut(true);
    try {await signOutAction();setSigningOut(false);}
    catch(error) {unstable_rethrow(error);setSigningOut(false);toast.error("Couldn't sign out. Check your connection and try again.");}
  };
  const [billing, setBilling] = useState<OpenRouterUsage | null>(null);
  const [billingChecking, setBillingChecking] = useState(false);
  useEffect(() => {
    if (!menuOpen || busy || own?.provider !== "openrouter") return;
    let current = true;
    void Promise.resolve().then(() => { if (current) { setBilling(null); setBillingChecking(true); } });
    void getOpenRouterUsage().then(value => { if (current) setBilling(value); }).catch(() => { if (current) setBilling(null); }).finally(() => { if (current) setBillingChecking(false); });
    return () => { current = false; };
  }, [menuOpen, busy, own?.provider]);
  const allowance = aiAllowance(usage);
  const provider = own && modelProvider(own.provider, own.model);
  const service = provider ? provider === "anthropic" ? "Claude" : PROVIDER_LABEL[provider] : "Pandora AI";
  const description = useId();
  const motionHint = useId();
  const serviceHint = useId();
  const warned = useRef("");
  const request = useRef(0);
  const refresh = useCallback(() => {
    const version = ++request.current;
    void loadAiStatus(email).then(status => { if (version === request.current) { setUsage(status.shared); setOwn(activeOwnAi(status)); } })
      .catch(() => { if (version === request.current) { setUsage(null); setOwn(null); } });
  }, [email]);
  useEffect(() => {
    if (busy) return;
    void refresh();
    window.addEventListener("pandora:ai-status", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => { window.removeEventListener("pandora:ai-status", refresh); window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh); };
  }, [busy, refresh]);
  useEffect(() => {
    const day = new Date().toISOString().slice(0, 10);
    const failed = own?.status === "error";
    if (!failed && (own || !allowance?.low)) { if (warned.current) toast.dismiss("ai-allowance"); warned.current = ""; return; }
    const key = day + (failed ? ":" + own.provider : allowance?.remaining ? ":low" : ":empty");
    if (warned.current === key) return;
    warned.current = key;
    toast.warning(failed ? "Your selected AI is unavailable." : allowance?.remaining ? "AI usage is low." : "Pandora AI usage has run out for today.", {
      id: "ai-allowance", duration: 10_000,
      description: failed || !allowance?.remaining ? "Select another AI in Settings, or continue manually." : allowance.remaining + " uses left today. You can select another AI or continue manually.",
      action: { label: "Choose AI", onClick: () => onPanel("settings") },
    });
  }, [allowance, own, onPanel]);
  const openingPanel = useRef(false);
  function selectPanel(panel: "profile" | "settings" | "export" | "feedback" | "ai-usage") {
    openingPanel.current = true;
    onPanel(panel);
  }
  const itemClass = "flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm outline-none data-highlighted:bg-muted";
  return (
    <><DropdownMenu.Root onOpenChange={open => { setMenuOpen(open); if (open) void refresh(); }}>
      <DropdownMenu.Trigger asChild>
        <Button ref={triggerRef} variant="ghost" className="workspace-profile h-auto min-h-11 justify-self-end gap-1.5 rounded-full border bg-card py-1 pl-1 pr-2.5" aria-label="Open profile menu" aria-describedby={description}>
          <span className="relative grid size-9 shrink-0 place-items-center">
            <svg aria-hidden viewBox="0 0 36 36" className="pointer-events-none absolute inset-0 size-full -rotate-90 fill-none" strokeWidth="2">
              <circle cx="18" cy="18" r="16" className="stroke-border" />
              {!own && allowance && <circle data-ai-usage-ring cx="18" cy="18" r="16" pathLength="100" strokeDasharray={`${allowance.fraction * 100} 100`} strokeLinecap="round" style={{ stroke: allowance.low ? "var(--workspace-orange)" : "var(--workspace-blue-soft)" }} />}
            </svg>
          <Avatar.Root className="flex size-7 items-center justify-center overflow-hidden rounded-full bg-muted">
            <Avatar.Image src={avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
            <Avatar.Fallback><UserRound aria-hidden="true" className="size-4" /></Avatar.Fallback>
          </Avatar.Root>
          </span>
          <span id={description} className="sr-only">{own ? `${service}: ${own.model ?? "model not reported"}` : allowance ? `${allowance.remaining} of ${allowance.limit} AI uses remaining today` : "AI usage unavailable"}</span>
          <ChevronDown aria-hidden="true" className="size-3 opacity-60" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenuContent style={{ maxHeight: "min(var(--radix-dropdown-menu-content-available-height), calc(100dvh - 2rem))" }} onCloseAutoFocus={(event) => { if (openingPanel.current) { event.preventDefault(); openingPanel.current = false; } }} className="w-64 max-w-[calc(100vw-2rem)]">
          <DropdownMenuItem className={`${itemClass} mb-1 border border-foreground/15 bg-muted shadow-inset`} style={{ backdropFilter: "var(--surface-glass-filter)" }} onSelect={() => selectPanel("profile")} aria-label="Edit profile"><Avatar.Root className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted"><Avatar.Image src={avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /><Avatar.Fallback><UserRound aria-hidden className="size-4" /></Avatar.Fallback></Avatar.Root><div className="min-w-0"><p className="truncate text-sm">{name || "Your workspace"}</p><p className="mt-1 truncate text-xs text-muted-foreground">{email}</p></div></DropdownMenuItem>
          <PopupBody tabIndex={-1} style={{ flexShrink: 1, maskImage: "linear-gradient(to bottom, transparent, black 4px, black calc(100% - 4px), transparent)" }} className="px-0 py-1 [&>*]:shrink-0">
          <DropdownMenu.Group aria-label="AI service">
            <DropdownMenuItem aria-label="Settings" aria-describedby={serviceHint} onSelect={() => selectPanel("settings")} className="cursor-pointer space-y-2 rounded-lg px-3 py-3 outline-none data-highlighted:bg-muted">
              <div id={serviceHint} className="space-y-2">
              <div className="flex items-center gap-2">
                {provider ? <AiProviderIcon provider={provider} className="size-5" /> : <span aria-hidden className="brand-icon size-5 shrink-0" />}
                <p className="min-w-0 flex-1 text-sm font-medium">{service}</p>
                <Settings aria-hidden className="size-4 shrink-0" />
              </div>
              {own ? <>
                <p className="break-words text-xs text-muted-foreground">{own.model ?? "Model not reported"}</p>
                {own.provider === "openrouter" && billing ? <div className="space-y-1 text-xs leading-5 text-muted-foreground">
                  <p>OpenRouter · {billing.tier} tier</p>
                  {billing.freeRequests ? <p>{billing.freeRequests.remaining} of {billing.freeRequests.limit} free model requests left today</p> : null}
                  <p>{billing.daily !== null ? `$${billing.daily.toFixed(2)} used today · ` : ""}${billing.used.toFixed(2)} total key usage</p>
                  {billing.remaining !== null && <p>${billing.remaining.toFixed(2)} key allowance remaining</p>}
                </div> : <p role="status" className="text-xs leading-5 text-muted-foreground">{billingChecking && own.provider === "openrouter" ? "Checking tier and usage…" : `${own.provider === "openrouter" && provider !== "openrouter" ? "Via OpenRouter" : "Your API key"} · tier and usage not reported.`}</p>}
                <p className="text-xs leading-5 text-muted-foreground">Pandora AI is on standby.</p>
              </> : allowance ? <>
                <p role="status" className="text-sm tabular-nums">{allowance.remaining} of {allowance.limit} uses left today</p>
                <div role="meter" aria-label="AI uses remaining" aria-valuemin={0} aria-valuemax={allowance.limit} aria-valuenow={allowance.remaining} className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full" style={{ width: `${allowance.fraction * 100}%`, background: "var(--brand-gradient)" }} /></div>
                <p className="text-xs leading-5 text-muted-foreground">{allowance.low ? allowance.remaining ? "Running low. " : "Daily allowance used up. " : ""}Resets daily. Manual tags and local search stay available.</p>
              </> : <p role="status" className="text-xs text-muted-foreground">Usage unavailable. Check again when connected.</p>}
              </div>
            </DropdownMenuItem>
            <DropdownMenuItem className={itemClass} onSelect={() => selectPanel("ai-usage")}><CircleHelp aria-hidden className="size-4 shrink-0" /><span className="text-xs leading-5">Learn how AI works on Pandora</span></DropdownMenuItem>
          </DropdownMenu.Group>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.CheckboxItem aria-label="Reduce motion" aria-describedby={motionHint} checked={!backgroundMotion} onCheckedChange={checked => onBackgroundMotionChange(!checked)} onSelect={event => event.preventDefault()} className={`${itemClass} justify-between`}>
            <span className="space-y-1"><span className="block">Reduce motion</span><span id={motionHint} className="block text-xs leading-5 text-muted-foreground">Pauses animated backgrounds and glows.</span></span><span aria-hidden className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors motion-reduce:transition-none ${backgroundMotion ? "bg-muted" : "bg-foreground"}`}><span className={`absolute top-0.5 size-3.5 rounded-full transition-transform motion-reduce:transition-none ${backgroundMotion ? "left-0.5 bg-foreground" : "left-0.5 translate-x-4 bg-background"}`} /></span>
          </DropdownMenu.CheckboxItem>
          <DropdownMenuItem className={itemClass} onSelect={() => selectPanel("export")}><Download aria-hidden="true" className="size-4" />Export graph</DropdownMenuItem>
          <DropdownMenuItem className={itemClass} onSelect={() => selectPanel("feedback")}><MessageSquare aria-hidden="true" className="size-4" />Feedback</DropdownMenuItem>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          </PopupBody>
          {/* Call the action directly: a form inside the menu is unmounted as the menu closes, before it can submit. */}
          {signOutAction ? <DropdownMenuItem disabled={signingOut} className={`${itemClass} text-destructive`} onSelect={() => void leave()}><LogOut aria-hidden="true" className="size-4" />Sign out</DropdownMenuItem> : <DropdownMenuItem disabled className={`${itemClass} text-destructive opacity-70`}><LogOut aria-hidden="true" className="size-4" />Sign out (preview)</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
    <Dialog open={signingOut}><DialogContent showCloseButton={false} className="workspace-dialog items-center gap-4 px-6 py-10" onEscapeKeyDown={event=>event.preventDefault()} onInteractOutside={event=>event.preventDefault()}>
      <Breathe size={48}/><DialogTitle className="text-lg" aria-live="polite">Signing out…</DialogTitle><DialogDescription className="sr-only">Please wait while Pandora signs you out.</DialogDescription>
    </DialogContent></Dialog></>
  );
}
