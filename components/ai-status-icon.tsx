"use client";

import { CloudAlert, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PopupBody } from "@/components/ui/popup-body";

export function AiStatusIcon({ available, checking = false, message, onSettings }: { available: boolean; checking?: boolean; message: string; onSettings?: () => void }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hover = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const leave = () => { timer.current = setTimeout(() => setOpen(false), 200); };
  if (!available && !checking && onSettings) return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button ref={trigger} type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" aria-label="AI unavailable" onMouseEnter={() => { clearTimeout(timer.current); hover.current = true; setOpen(true); }} onMouseLeave={leave} onKeyDown={() => { hover.current = false; }}>
        <CloudAlert aria-hidden className="size-4" />
      </Button>
    </PopoverTrigger>
    <PopoverContent aria-label="AI connection" side="top" sideOffset={8} onMouseEnter={() => clearTimeout(timer.current)} onMouseLeave={leave}
      onOpenAutoFocus={(event) => { if (hover.current) event.preventDefault(); }} onCloseAutoFocus={(event) => event.preventDefault()}
      onEscapeKeyDown={(event) => { event.stopPropagation(); trigger.current?.focus(); }}>
      <PopupBody className="px-1"><p className="text-xs leading-5">{message}</p></PopupBody>
      <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => { setOpen(false); onSettings(); }}>Enable AI in Settings</Button>
    </PopoverContent>
  </Popover>;
  return <Tooltip delayDuration={1000}>
    <TooltipTrigger asChild>
      <Button type="button" variant="ghost" size="icon" className="relative size-8 shrink-0 text-muted-foreground" aria-label={checking ? "Checking AI" : available ? "AI available" : "AI unavailable"}>
        {available || checking ? <Sparkles aria-hidden className="size-4" /> : <CloudAlert aria-hidden className="size-4" />}
      </Button>
    </TooltipTrigger>
    <TooltipContent side="top" sideOffset={8}>{available ? "AI is online" : message}</TooltipContent>
  </Tooltip>;
}
