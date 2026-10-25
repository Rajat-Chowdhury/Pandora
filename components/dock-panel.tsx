"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { Popover } from "radix-ui";
import gsap from "gsap";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { PopupBody } from "@/components/ui/popup-body";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: RefObject<HTMLDivElement | null>;
  onCloseAutoFocus?: (event: Event) => void;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
};

export function DockPanel({ open, onOpenChange, anchorRef, ...props }: Props) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <Popover.Anchor virtualRef={anchorRef} />
      <Popover.Portal><PanelSurface {...props} anchorRef={anchorRef} /></Popover.Portal>
    </Popover.Root>
  );
}

function PanelSurface({ title, description, children, footer, className, onCloseAutoFocus, anchorRef }: Omit<Props, "open" | "onOpenChange">) {
  const surface = useRef<HTMLDivElement>(null);
  const interactedOutside = useRef(false);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(surface.current, { opacity: 0, y: 8, scale: 0.98 }, {
        opacity: 1, y: 0, scale: 1, duration: 0.18, ease: "power2.out", clearProps: "opacity,transform",
      });
    });
    return () => media.revert();
  }, []);
  return (
    <Popover.Content ref={surface} side="top" align="center" sideOffset={12} collisionPadding={12} avoidCollisions={false}
      onInteractOutside={(event) => {
        interactedOutside.current = true;
        if (anchorRef.current?.contains(event.target as Node)) event.preventDefault();
      }}
      onCloseAutoFocus={(event) => {
        if (interactedOutside.current) event.preventDefault();
        else onCloseAutoFocus?.(event);
      }}
      className={cn("workspace-tool-panel z-40 flex flex-col max-h-[min(85dvh,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) origin-bottom gap-0 overflow-hidden overscroll-contain rounded-2xl border bg-popover p-0 text-sm text-foreground outline-none motion-reduce:transition-none", className)}>
      <div className="shrink-0 space-y-2 px-4 pt-4 pb-2 pr-12">
        <Popover.Title className="font-heading text-2xl">{title}</Popover.Title>
        <Popover.Description className="text-sm leading-5 text-muted-foreground">{description}</Popover.Description>
      </div>
      <PopupBody className="px-4">{children}</PopupBody>
      {footer && <div data-popup-footer className="shrink-0 px-4 pt-2 pb-4">{footer}</div>}
      <Popover.Close asChild><Button variant="ghost" size="icon-sm" className="absolute right-3 top-3" aria-label="Close" title="Close" tooltipDelay={1000}><X aria-hidden="true" /></Button></Popover.Close>
    </Popover.Content>
  );
}
