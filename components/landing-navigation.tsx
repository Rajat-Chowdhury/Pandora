"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { PopupBody } from "@/components/ui/popup-body";

const sections = [["#how", "How it works"], ["#features", "Features"], ["#ai-usage", "AI included"], ["#stories", "Stories"]];

export function LandingNavigation() {
  const [open, setOpen] = useState(false);
  return <>
    <nav aria-label="Sections" className="landing-desktop-nav">{sections.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
    <div className="landing-mobile-nav"><Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button variant="ghost" size="icon-lg" aria-label="Open navigation"><Menu aria-hidden /></Button></PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-2 motion-reduce:animate-none motion-reduce:transition-none"><PopupBody className="px-0"><nav aria-label="Mobile sections" className="grid gap-1">
        {sections.map(([href, label]) => <a key={href} href={href} className="rounded-lg px-3 py-3 text-sm hover:bg-subtle" onClick={() => setOpen(false)}>{label}</a>)}
        <Link href="/login" className="rounded-lg px-3 py-3 text-sm hover:bg-subtle" onClick={() => setOpen(false)}>Log in</Link>
      </nav></PopupBody></PopoverContent>
    </Popover></div>
  </>;
}
