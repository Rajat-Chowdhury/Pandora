"use client";

import { useEffect, useRef } from "react";
import { avatarSrc, isAvatar } from "@/lib/avatar";

export function SelectedAvatar({ avatar }: { avatar: string }) {
  const overlay = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = overlay.current;
    if (!host || !isAvatar(avatar)) return;
    const controller = new AbortController();
    const motion = matchMedia("(prefers-reduced-motion: no-preference) and (any-hover: hover) and (any-pointer: fine)");
    let frame = 0;
    let look: SVGElement | null = null;
    const reset = () => {
      cancelAnimationFrame(frame);
      look?.style.removeProperty("animation");
      look?.style.removeProperty("transform");
      look?.style.removeProperty("transition");
    };
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      if (!motion.matches || event.pointerType !== "mouse") return reset();
      frame = requestAnimationFrame(() => {
        const rect = host.getBoundingClientRect();
        const dx = event.clientX - rect.left - rect.width / 2;
        const dy = event.clientY - rect.top - rect.height / 2;
        if (Math.hypot(dx, dy) > rect.width * 2) return reset();
        if (!look) return;
        look.style.animation = "none";
        look.style.transition = "transform 100ms ease-out";
        look.style.transform = `translate(${Math.max(-4, Math.min(4, dx / rect.width * 4))}px, ${Math.max(-3, Math.min(3, dy / rect.height * 3))}px)`;
      });
    };
    const leave = (event: PointerEvent) => { if (!event.relatedTarget) reset(); };
    // Only inline SVGs from our validated, locally generated avatar endpoint.
    void fetch(avatarSrc(avatar), { signal: controller.signal }).then(async response => {
      if (!response.ok) return;
      const document = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
      if (controller.signal.aborted || document.documentElement.tagName !== "svg") return;
      const svg = window.document.importNode(document.documentElement, true);
      svg.setAttribute("width", "100%");
      svg.setAttribute("height", "100%");
      host.replaceChildren(svg);
      look = host.querySelector<SVGElement>(".dbga-look");
    }).catch(() => { /* The image underneath remains available if enhancement fails. */ });
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerout", leave);
    window.addEventListener("blur", reset);
    motion.addEventListener("change", reset);
    return () => {
      controller.abort(); reset(); host.replaceChildren();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("blur", reset);
      motion.removeEventListener("change", reset);
    };
  }, [avatar]);
  return <span className="relative mx-auto block size-32 overflow-hidden rounded-full bg-subtle sm:size-40">
    {/* eslint-disable-next-line @next/next/no-img-element -- local cached SVG with a progressive pointer enhancement */}
    <img src={avatarSrc(avatar)} alt="Selected profile picture" width={160} height={160} className="size-full" />
    <span ref={overlay} aria-hidden className="pointer-events-none absolute inset-0" />
  </span>;
}
