"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const WIDE = "(min-width: 900px) and (min-height: 640px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/**
 * Scroll choreography (D-200). Wide screens: each `[data-stack]` section stays put while the next sheet slides over it;
 * How it works keeps a sticky text column alongside scrolling illustrations; the stories pan sideways. Every size: blocks reveal once. Reduced motion or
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

      stack(features);

      const stories = scope.querySelector<HTMLElement>(".landing-stories-section")!;
      const track = stories.querySelector<HTMLElement>(".landing-stories")!;
      const distance = () => track.scrollWidth - track.clientWidth;
      const storiesStart = () => `top ${scope.querySelector<HTMLElement>(".landing-header")!.offsetHeight + 24 - stories.querySelector<HTMLElement>("h2")!.offsetTop - stories.clientTop}px`;
      gsap.to(track, { x: () => -distance(), ease: "none", scrollTrigger: { trigger: stories, start: storiesStart, end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true } });

    });
    // Pinning changes visual bounds; use layout offsets and the spacer's original position.
    const layoutTop = (element: HTMLElement) => {
      let top = 0;
      for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop;
      return top;
    };
    const alignSection = (hash: string, behavior: ScrollBehavior) => {
      if (!["#how", "#features", "#stories"].includes(hash)) return;
      const section = scope.querySelector<HTMLElement>(hash);
      const heading = section?.querySelector<HTMLElement>("h2");
      if (!section || !heading) return;
      ScrollTrigger.refresh();
      const origin = section.parentElement?.classList.contains("pin-spacer") ? section.parentElement : section;
      const header = scope.querySelector<HTMLElement>(".landing-header")!;
      const copy = section.querySelector<HTMLElement>(".landing-how-copy");
      const inset = copy && getComputedStyle(copy).position === "sticky"
        ? section.clientTop + parseFloat(getComputedStyle(section.querySelector<HTMLElement>(".landing-how")!).paddingTop) + heading.offsetTop
        : layoutTop(heading) - layoutTop(section);
      const top = layoutTop(origin) + inset - header.offsetHeight - 24;
      window.scrollTo({ top, behavior });
    };
    const navigate = (event: MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href="#how"], a[href="#features"], a[href="#stories"]');
      if (!link) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(history.state, "", link.hash);
      alignSection(link.hash, matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");
    };
    scope.addEventListener("click", navigate);
    const onHashChange = () => alignSection(location.hash, "instant");
    window.addEventListener("hashchange", onHashChange);

    media.add("all", () => {
      const how = scope.querySelector<HTMLElement>(".landing-how")!;
      const art = gsap.utils.toArray<HTMLElement>(".landing-how-art > *", scope);
      art.forEach((image, index) => {
        const select = () => dispatchEvent(new CustomEvent("landing-step", { detail: index }));
        ScrollTrigger.create({
          trigger: image, start: "top 55%", end: "bottom 55%",
          onEnter: select, onEnterBack: select,
          onUpdate: self => { if (self.isActive) how.style.setProperty("--progress", String(self.progress)); },
        });
      });
    });
    const initialHash = location.hash;
    let cancelled = false;
    let anchorFrame = 0;
    const restoreAnchor = () => {
      void document.fonts.ready.then(() => {
        if (!cancelled) anchorFrame = requestAnimationFrame(() => {
          if (location.hash === initialHash) alignSection(initialHash, "instant");
        });
      });
    };
    if (document.readyState === "complete") restoreAnchor();
    else window.addEventListener("load", restoreAnchor, { once: true });

    media.add("(prefers-reduced-motion: no-preference)", () => {
      for (const title of gsap.utils.toArray<HTMLElement>(".landing-sweep", scope)) {
        ScrollTrigger.create({ trigger: title, start: "top 85%", once: true, onEnter: () => title.setAttribute("data-sweep", "") });
      }
      for (const block of gsap.utils.toArray<HTMLElement>("[data-reveal]", scope)) {
        if (block.getBoundingClientRect().top < innerHeight) continue; // already on screen: never hide it after paint
        gsap.from(block.children.length > 1 ? block.children : block, { opacity: 0, y: 28, duration: 0.8, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: block, start: "top 85%", once: true } });
      }
    });
    // The Add button's cloud follows the pointer inside every orb button (D-201), as in the app.
    const follow = (event: PointerEvent) => {
      const orb = (event.target as Element | null)?.closest<HTMLElement>(".landing-orb");      const targets = orb ? [orb] : [];
      for (const target of targets) {
        const box = target.getBoundingClientRect();
        target.style.setProperty("--pointer-x", `${event.clientX - box.left}px`);
        target.style.setProperty("--pointer-y", `${event.clientY - box.top}px`);
      }
    };
    scope.addEventListener("pointermove", follow);
    return () => {
      cancelled = true;
      cancelAnimationFrame(anchorFrame);
      window.removeEventListener("load", restoreAnchor);
      window.removeEventListener("hashchange", onHashChange);
      media.revert();
      scope.removeEventListener("pointermove", follow);
      scope.removeEventListener("click", navigate);
    };
  }, []);
  return <div ref={root} className="landing">{children}</div>;
}
