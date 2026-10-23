"use client";

import { useEffect } from "react";
import "./card-glow.css";

/**
 * One delegated pointer listener for every pointer-following glow on every page: cards (also in dialogs and popovers)
 * and the brand orb buttons, whose cloud follows the pointer (D-201).
 */
export function CardGlow() {
  useEffect(() => {
    let frame = 0;
    const pressed = new Map<number, HTMLElement[]>();
    const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
    const clear = (target: HTMLElement) => {
      clearTimeout(timers.get(target)); timers.delete(target); target.removeAttribute("data-pressed-glow");
    };
    const press = (event: PointerEvent) => {
      if (event.pointerType === "mouse" || !(event.target instanceof Element)) return;
      const targets = [...new Set([event.target.closest<HTMLElement>(".landing-orb, .landing-btn-ghost, .glow-ring, .workspace-add"), event.target.closest<HTMLElement>(".card-glow")])].filter((target): target is HTMLElement => !!target && !target.matches(":disabled, [aria-disabled=true]"));
      for (const target of targets) {
        clear(target);
        const box = target.getBoundingClientRect();
        target.style.setProperty("--pointer-x", `${event.clientX - box.left}px`);
        target.style.setProperty("--pointer-y", `${event.clientY - box.top}px`);
        target.setAttribute("data-pressed-glow", "");
        timers.set(target, setTimeout(() => clear(target), 900));
      }
      pressed.set(event.pointerId, targets);
    };
    const release = (event: PointerEvent) => {
      const targets = pressed.get(event.pointerId);
      if (!targets) return;
      pressed.delete(event.pointerId);
      for (const target of targets) {
        clearTimeout(timers.get(target));
        if (event.type === "pointercancel") clear(target);
        else timers.set(target, setTimeout(() => clear(target), 450));
      }
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
      const group = event.target.closest(".landing-bento, .landing-cards, [data-card-glow-group]");
      const card = event.target.closest<HTMLElement>(".card-glow");
      const orb = event.target.closest<HTMLElement>(".landing-orb, .landing-btn-ghost");
      const targets = [...(group ? Array.from(group.children) as HTMLElement[] : card ? [card] : []), ...(orb ? [orb] : [])];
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
      const button = event.target.closest<HTMLElement>(".landing-orb, .landing-btn-ghost");
      button?.style.setProperty("--pointer-x", "50%"); button?.style.setProperty("--pointer-y", "50%");
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("focusin", focus);
    document.addEventListener("pointerdown", press, { passive: true, capture: true });
    document.addEventListener("pointerup", release, { passive: true, capture: true });
    document.addEventListener("pointercancel", release, { passive: true, capture: true });
    return () => {
      document.removeEventListener("pointermove", move); document.removeEventListener("focusin", focus); cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", press, true); document.removeEventListener("pointerup", release, true); document.removeEventListener("pointercancel", release, true);
      for (const target of timers.keys()) clear(target);
      pressed.clear();
    };
  }, []);
  return null;
}
