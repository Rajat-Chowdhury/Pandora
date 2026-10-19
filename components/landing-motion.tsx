"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const WIDE = "(min-width: 900px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)";

/**
 * Scroll choreography (D-200). Wide screens: each `[data-stack]` section stays put while the next sheet slides over it;
 * How it works pins and steps with scroll; the stories pan sideways. Every size: blocks reveal once. Reduced motion or
 * small screens keep the plain document flow. The hero's gradient words animate in CSS (D-201).
 */
export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const scope = root.current!;
    const media = gsap.matchMedia(scope);

    media.add(WIDE, () => {
      // ScrollTrigger measures in creation order, so everything is created top to bottom.
      const stack = (section: HTMLElement) => {
        const next = section.nextElementSibling as HTMLElement;
        // Tall sections pin once their end is on screen, so nothing is skipped.
        const start = () => section.offsetHeight > innerHeight ? "bottom bottom" : "top top";
        ScrollTrigger.create({ trigger: section, start, endTrigger: next, end: "top top", pin: true, pinSpacing: false, invalidateOnRefresh: true });
        gsap.to(section.children, { scale: 0.94, opacity: 0.35, ease: "none", transformOrigin: "50% 0%", scrollTrigger: { trigger: next, start: "top bottom", end: "top top", scrub: true, invalidateOnRefresh: true } });
      };
      const [cards, features] = gsap.utils.toArray<HTMLElement>("[data-stack]", scope);
      stack(cards);

      const how = scope.querySelector<HTMLElement>(".landing-how-section")!;
      let step = -1;
      const steps = ScrollTrigger.create({
        trigger: how, start: "top top", end: "+=180%", pin: true,
        onUpdate: self => {
          const next = Math.min(2, Math.floor(self.progress * 3));
          if (next !== step) { step = next; dispatchEvent(new CustomEvent("landing-step", { detail: next })); }
          how.style.setProperty("--progress", String(self.progress * 3 - next));
        },
      });
      const go = (event: Event) => scrollTo({ top: steps.start + (steps.end - steps.start) * ((event as CustomEvent<number>).detail + 0.5) / 3, behavior: "smooth" });
      addEventListener("landing-step-go", go);

      stack(features);

      const stories = scope.querySelector<HTMLElement>(".landing-stories-section")!;
      const track = stories.querySelector<HTMLElement>(".landing-stories")!;
      const distance = () => track.scrollWidth - track.clientWidth;
      gsap.to(track, { x: () => -distance(), ease: "none", scrollTrigger: { trigger: stories, start: "top top", end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true } });

    });

    media.add("(prefers-reduced-motion: no-preference)", () => {
      for (const block of gsap.utils.toArray<HTMLElement>("[data-reveal]", scope)) {
        if (block.getBoundingClientRect().top < innerHeight) continue; // already on screen: never hide it after paint
        gsap.from(block.children.length > 1 ? block.children : block, { opacity: 0, y: 28, duration: 0.8, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: block, start: "top 85%", once: true } });
      }
    });
    // The Add button's cloud follows the pointer inside every orb button (D-201), as in the app.
    const follow = (event: PointerEvent) => {
      const orb = (event.target as Element | null)?.closest<HTMLElement>(".landing-orb");
      const grid = (event.target as Element | null)?.closest<HTMLElement>(".landing-bento");
      const targets = grid ? Array.from(grid.children) as HTMLElement[] : orb ? [orb] : [];
      for (const target of targets) {
        const box = target.getBoundingClientRect();
        target.style.setProperty("--pointer-x", `${event.clientX - box.left}px`);
        target.style.setProperty("--pointer-y", `${event.clientY - box.top}px`);
      }
    };
    scope.addEventListener("pointermove", follow);
    return () => { media.revert(); scope.removeEventListener("pointermove", follow); };
  }, []);
  return <div ref={root} className="landing">{children}</div>;
}
