"use client";

import { useRef, type Ref } from "react";
import { DropdownMenu } from "radix-ui";
import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ProfileMenu({ email, signOutAction, onPanel, triggerRef }: {
  email: string;
  signOutAction?: () => Promise<void>;
  onPanel: (panel: "profile" | "settings") => void;
  triggerRef: Ref<HTMLButtonElement>;
}) {
  const openingPanel = useRef(false);
  function selectPanel(panel: "profile" | "settings") {
    openingPanel.current = true;
    onPanel(panel);
  }
  const itemClass = "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm outline-none data-highlighted:bg-muted";
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button ref={triggerRef} variant="ghost" className="h-11 gap-2 rounded-full border bg-card px-2.5" aria-label="Open profile menu">
          <span className="flex size-7 items-center justify-center rounded-full bg-muted"><UserRound aria-hidden="true" className="size-4" /></span>
          <ChevronDown aria-hidden="true" className="size-3 text-muted-foreground" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} onCloseAutoFocus={(event) => { if (openingPanel.current) { event.preventDefault(); openingPanel.current = false; } }} className="workspace-menu z-50 w-64 max-w-[calc(100vw-2rem)] rounded-xl border bg-popover p-1.5">
          <div className="border-b px-3 py-3"><p className="text-sm">Your workspace</p><p className="mt-1 truncate text-xs text-muted-foreground">{email}</p></div>
          <DropdownMenu.Item className={itemClass} onSelect={() => selectPanel("profile")}><UserRound aria-hidden="true" className="size-4" />Profile</DropdownMenu.Item>
          <DropdownMenu.Item className={itemClass} onSelect={() => selectPanel("settings")}><Settings aria-hidden="true" className="size-4" />Settings</DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          {signOutAction ? <form action={signOutAction}><DropdownMenu.Item asChild><button type="submit" className={`${itemClass} w-full`}><LogOut aria-hidden="true" className="size-4" />Sign out</button></DropdownMenu.Item></form> : <DropdownMenu.Item disabled className={`${itemClass} opacity-50`}><LogOut aria-hidden="true" className="size-4" />Sign out (preview)</DropdownMenu.Item>}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
