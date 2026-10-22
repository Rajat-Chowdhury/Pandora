"use client";

import { useCallback, useEffect, useId, useRef, useState, type Ref } from "react";
import { Avatar, DropdownMenu } from "radix-ui";
import { ChevronDown, Download, LogOut, MessageSquare, Settings, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAiStatus, type SharedAi } from "@/app/app/ai-actions";
import { aiAllowance } from "@/lib/ai-usage";
import type { Provider } from "@/lib/ai";
import { activeOwnAi, OwnAiActive } from "@/components/own-ai-active";
import { toast } from "sonner";

export function ProfileMenu({ email, name, avatarUrl, signOutAction, onPanel, triggerRef, busy = false }: {
  email: string;
  name?: string;
  avatarUrl?: string;
  signOutAction?: () => Promise<void>;
  onPanel: (panel: "profile" | "settings" | "export" | "feedback") => void;
  triggerRef: Ref<HTMLButtonElement>;
  busy?: boolean;
}) {
  const [usage, setUsage] = useState<SharedAi>(null);
  const [own, setOwn] = useState<Provider | null>(null); // your own AI answers first (D-323)
  const allowance = aiAllowance(usage);
  const description = useId();
  const warned = useRef("");
  const request = useRef(0);
  const refresh = useCallback(() => {
    const version = ++request.current;
    void getAiStatus().then(status => { if (version === request.current) { setUsage(status.shared); setOwn(activeOwnAi(status)?.provider ?? null); } })
      .catch(() => { if (version === request.current) setUsage(null); });
  }, []);
  useEffect(() => {
    if (busy) return;
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh); };
  }, [busy, refresh]);
  useEffect(() => {
    if (!allowance?.low || own) return; // your own AI is answering: Pandora AI uses aren't being spent
    const key = new Date().toISOString().slice(0, 10) + (allowance.remaining ? ":low" : ":empty");
    if (warned.current === key) return;
    warned.current = key;
    toast.warning(allowance.remaining ? `AI allowance running low: ${allowance.remaining} uses left today.` : "Today's AI allowance is used up. You can still search and tag manually.", { id: "ai-allowance" });
  }, [allowance, own]);
  const openingPanel = useRef(false);
  function selectPanel(panel: "profile" | "settings" | "export" | "feedback") {
    openingPanel.current = true;
    onPanel(panel);
  }
  const itemClass = "flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm outline-none data-highlighted:bg-muted";
  return (
    <DropdownMenu.Root onOpenChange={open => { if (open) void refresh(); }}>
      <DropdownMenu.Trigger asChild>
        <Button ref={triggerRef} variant="ghost" className="workspace-profile h-auto min-h-11 justify-self-end gap-1.5 rounded-full border bg-card py-1 pl-1 pr-2.5" aria-label="Open profile menu" aria-describedby={description}>
          <span className="relative grid size-9 shrink-0 place-items-center">
            <svg aria-hidden viewBox="0 0 36 36" className="pointer-events-none absolute inset-0 size-full -rotate-90 fill-none" strokeWidth="2">
              <circle cx="18" cy="18" r="16" className="stroke-border" />
              {allowance && <circle data-ai-usage-ring cx="18" cy="18" r="16" pathLength="100" strokeDasharray={`${allowance.fraction * 100} 100`} strokeLinecap="round" style={{ stroke: allowance.low ? "var(--workspace-orange)" : "var(--workspace-blue-soft)" }} />}
            </svg>
          <Avatar.Root className="flex size-7 items-center justify-center overflow-hidden rounded-full bg-muted">
            <Avatar.Image src={avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
            <Avatar.Fallback><UserRound aria-hidden="true" className="size-4" /></Avatar.Fallback>
          </Avatar.Root>
          </span>
          <span id={description} className="sr-only">{allowance ? `${allowance.remaining} of ${allowance.limit} AI uses remaining today` : "AI usage unavailable"}</span>
          <ChevronDown aria-hidden="true" className="size-3 opacity-60" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={16} style={{ maxHeight: "min(var(--radix-dropdown-menu-content-available-height), calc(100dvh - 2rem))" }} onCloseAutoFocus={(event) => { if (openingPanel.current) { event.preventDefault(); openingPanel.current = false; } }} className="workspace-menu z-50 flex w-64 max-w-[calc(100vw-2rem)] flex-col gap-1 overflow-y-auto overscroll-contain rounded-xl border bg-popover p-2 [&>*]:shrink-0">
          <DropdownMenu.Item className={`${itemClass} mb-1 border border-foreground/15 bg-muted shadow-inset`} style={{ backdropFilter: "var(--surface-glass-filter)" }} onSelect={() => selectPanel("profile")} aria-label="Edit profile"><Avatar.Root className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted"><Avatar.Image src={avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /><Avatar.Fallback><UserRound aria-hidden className="size-4" /></Avatar.Fallback></Avatar.Root><div className="min-w-0"><p className="truncate text-sm">{name || "Your workspace"}</p><p className="mt-1 truncate text-xs text-muted-foreground">{email}</p></div></DropdownMenu.Item>
          <div className="space-y-2 border-b px-3 py-3" aria-label="AI usage">
            <p className="text-sm font-medium">Pandora AI</p>
            {own && <OwnAiActive provider={own} />}
            {allowance ? <>
              <p role="status" className="text-sm tabular-nums">{allowance.remaining} of {allowance.limit} uses left today</p>
              <div role="meter" aria-label="AI uses remaining" aria-valuemin={0} aria-valuemax={allowance.limit} aria-valuenow={allowance.remaining} className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full" style={{ width: `${allowance.fraction * 100}%`, background: "var(--brand-gradient)" }} /></div>
              <p className="text-xs leading-5 text-muted-foreground">{allowance.low ? allowance.remaining ? "Running low. " : "Daily allowance used up. " : ""}Resets daily. Manual tags and local search stay available.</p>
            </> : <p role="status" className="text-xs text-muted-foreground">Usage unavailable. Check again when connected.</p>}
          </div>
          <DropdownMenu.Item className={itemClass} onSelect={() => selectPanel("settings")}><Settings aria-hidden="true" className="size-4" />Settings</DropdownMenu.Item>
          <DropdownMenu.Item className={itemClass} onSelect={() => selectPanel("export")}><Download aria-hidden="true" className="size-4" />Export graph</DropdownMenu.Item>
          <DropdownMenu.Item className={itemClass} onSelect={() => selectPanel("feedback")}><MessageSquare aria-hidden="true" className="size-4" />Feedback</DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          {/* Call the action directly: a form inside the menu is unmounted as the menu closes, before it can submit. */}
          {signOutAction ? <DropdownMenu.Item className={`${itemClass} text-destructive`} onSelect={() => void signOutAction()}><LogOut aria-hidden="true" className="size-4" />Sign out</DropdownMenu.Item> : <DropdownMenu.Item disabled className={`${itemClass} text-destructive opacity-70`}><LogOut aria-hidden="true" className="size-4" />Sign out (preview)</DropdownMenu.Item>}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
