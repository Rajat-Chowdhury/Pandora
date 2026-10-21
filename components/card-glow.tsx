"use client";

import { useEffect } from "react";

/** One delegated pointer listener also reaches cards rendered in dialogs and popovers. */
export function CardGlow() {
  useEffect(() => {
    let frame = 0;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
      const group = event.target.closest(".landing-bento, .landing-cards");
      const card = event.target.closest<HTMLElement>(".card-glow");
      const targets = group ? Array.from(group.children) as HTMLElement[] : card ? [card] : [];
      cancelAnimationFrame(frame);
      if (!targets.length) return;
      const { clientX, clientY } = event;
      frame = requestAnimationFrame(() => {
        for (const target of targets) {
          const box = target.getBoundingClientRect();
          target.style.setProperty("--pointer-x", `${clientX - box.left}px`);
          target.style.setProperty("--pointer-y", `${clientY - box.top}px`);
        }
      });
    };
    const focus = (event: FocusEvent) => {
      if (!(event.target instanceof Element) || !event.target.matches(":focus-visible")) return;
      const card = event.target.closest<HTMLElement>(".card-glow");
      card?.style.setProperty("--pointer-x", "50%");
      card?.style.setProperty("--pointer-y", "50%");
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("focusin", focus);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("focusin", focus); cancelAnimationFrame(frame); };
  }, []);
  return null;
}
