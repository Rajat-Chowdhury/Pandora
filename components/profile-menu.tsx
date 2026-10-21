"use client";

import { useRef, type Ref } from "react";
import { Avatar, DropdownMenu } from "radix-ui";
import { ChevronDown, Download, LogOut, MessageSquare, Settings, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ProfileMenu({ email, name, avatarUrl, signOutAction, onPanel, triggerRef }: {
  email: string;
  name?: string;
  avatarUrl?: string;
  signOutAction?: () => Promise<void>;
  onPanel: (panel: "profile" | "settings" | "export" | "feedback") => void;
  triggerRef: Ref<HTMLButtonElement>;
}) {
  const openingPanel = useRef(false);
  function selectPanel(panel: "profile" | "settings" | "export" | "feedback") {
    openingPanel.current = true;
    onPanel(panel);
  }
  const itemClass = "flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm outline-none data-highlighted:bg-muted";
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button ref={triggerRef} variant="ghost" className="workspace-profile h-11 justify-self-end gap-2 rounded-full border bg-card px-2.5" aria-label="Open profile menu">
          <Avatar.Root className="flex size-7 items-center justify-center overflow-hidden rounded-full bg-muted">
            <Avatar.Image src={avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
            <Avatar.Fallback><UserRound aria-hidden="true" className="size-4" /></Avatar.Fallback>
          </Avatar.Root>
          <ChevronDown aria-hidden="true" className="size-3 opacity-60" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} onCloseAutoFocus={(event) => { if (openingPanel.current) { event.preventDefault(); openingPanel.current = false; } }} className="workspace-menu z-50 flex w-64 max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-xl border bg-popover p-2">
          <div className="mb-1 border-b px-3 py-3"><p className="truncate text-sm">{name || "Your workspace"}</p><p className="mt-1 truncate text-xs text-muted-foreground">{email}</p></div>
          <DropdownMenu.Item className={itemClass} onSelect={() => selectPanel("profile")}><UserRound aria-hidden="true" className="size-4" />Profile</DropdownMenu.Item>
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
