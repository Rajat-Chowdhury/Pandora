"use client";

import {DropdownMenu} from "radix-ui";
import type {ComponentProps} from "react";
import {cn} from "@/lib/utils";

export function DropdownMenuContent({className,...props}:ComponentProps<typeof DropdownMenu.Content>) {
  return <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={16} className={cn("workspace-menu z-50 flex flex-col gap-1 overflow-hidden overscroll-contain rounded-xl border bg-surface-raised p-2 [&>*]:shrink-0",className)} {...props}/>;
}

export function DropdownMenuItem({className,...props}:ComponentProps<typeof DropdownMenu.Item>) {
  return <DropdownMenu.Item className={cn("flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm outline-none data-highlighted:bg-subtle data-disabled:opacity-50",className)} {...props}/>;
}
