"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const WIDE = "(min-width: 900px) and (min-height: 640px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/**
 * How it works keeps a sticky text column alongside scrolling illustrations; wide-screen stories pan sideways.
 * Product and feature sections keep their natural height. Every size: blocks reveal once. Reduced motion or
 * small screens keep the plain document flow. The hero's gradient words animate in CSS (D-201).
 */
export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const scope = root.current!;
    const onDetailsToggle = (event: Event) => { if (event.target instanceof HTMLDetailsElement) ScrollTrigger.refresh(); };
    scope.addEventListener("toggle", onDetailsToggle, true);
    const media = gsap.matchMedia(scope);

    media.add(WIDE, () => {
      const stories = scope.querySelector<HTMLElement>(".landing-stories-section")!;
      const track = stories.querySelector<HTMLElement>(".landing-stories")!;
      const distance = () => track.scrollWidth - track.clientWidth;
      const storiesStart = () => `top ${scope.querySelector<HTMLElement>(".landing-header")!.offsetHeight}px`;
      gsap.to(track, { x: () => -distance(), ease: "none", scrollTrigger: { trigger: stories, start: storiesStart, end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true } });

    });
    // Pinning changes visual bounds; use layout offsets and the spacer's original position.
    const layoutTop = (element: HTMLElement) => {
      let top = 0;
      for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop;
      return top;
    };
    const alignSection = (hash: string, behavior: ScrollBehavior) => {
      if (!["#how", "#features", "#ai-usage", "#stories"].includes(hash)) return;
      const section = scope.querySelector<HTMLElement>(hash);
      const heading = section?.querySelector<HTMLElement>("h2");
      if (!section || !heading) return;
      ScrollTrigger.refresh();
      const origin = section.parentElement?.classList.contains("pin-spacer") ? section.parentElement : section;
      const header = scope.querySelector<HTMLElement>(".landing-header")!;
      const top = layoutTop(origin) - header.offsetHeight - (hash === "#how" ? 52 : 0);
      window.scrollTo({ top, behavior });
    };
    const navigate = (event: MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href="#how"], a[href="#features"], a[href="#ai-usage"], a[href="#stories"]');
      if (!link) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(history.state, "", link.hash);
      alignSection(link.hash, matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");
      if (document.fonts.status !== "loaded") restoreAnchor(link.hash);
    };
    document.addEventListener("click", navigate);
    const onHashChange = () => alignSection(location.hash, "instant");
    window.addEventListener("hashchange", onHashChange);

    media.add("all", () => {
      const how = scope.querySelector<HTMLElement>(".landing-how")!;
      const art = gsap.utils.toArray<HTMLElement>(".landing-flow-scene", scope);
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
    const restoreAnchor = (hash: string) => {
      void document.fonts.ready.then(() => {
        if (!cancelled) anchorFrame = requestAnimationFrame(() => {
          if (location.hash === hash) alignSection(hash, "instant");
        });
      });
    };
    const onLoad = () => restoreAnchor(initialHash);
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const cleanups = gsap.utils.toArray<HTMLElement>('.landing-flow, .landing-sweep', scope).map(title => {
        const replay = () => {
          title.setAttribute('data-sweep', '');
          title.setAttribute('data-replay', '');
          title.style.animation = 'none';
          void title.offsetWidth;
          title.style.removeProperty('animation');
        };
        const hover = (event: PointerEvent) => { if (event.pointerType === 'mouse') replay(); };
        const tap = (event: PointerEvent) => { if (event.pointerType !== 'mouse') replay(); };
        const key = (event: KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); replay(); } };
        let timer: ReturnType<typeof setInterval>;
        const observer = new IntersectionObserver(entries => {
          clearInterval(timer);
          if (entries.at(-1)!.isIntersecting) timer = setInterval(() => { if (!document.hidden) replay(); }, 5000);
        }, { threshold: .6 });
        observer.observe(title);
        title.tabIndex = 0;
        title.addEventListener('pointerenter', hover);
        title.addEventListener('pointerdown', tap);
        title.addEventListener('keydown', key);
        return () => { observer.disconnect(); clearInterval(timer); title.removeAttribute('tabindex'); title.removeEventListener('pointerenter', hover); title.removeEventListener('pointerdown', tap); title.removeEventListener('keydown', key); };
      });
      for (const title of gsap.utils.toArray<HTMLElement>(".landing-sweep", scope)) {
        ScrollTrigger.create({ trigger: title, start: "top 85%", once: true, onEnter: () => title.setAttribute("data-sweep", "") });
      }
      for (const block of gsap.utils.toArray<HTMLElement>("[data-reveal]", scope)) {
        if (block.getBoundingClientRect().top < innerHeight) continue; // already on screen: never hide it after paint
        gsap.from(block.children.length > 1 ? block.children : block, { opacity: 0, y: 28, duration: 0.8, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: block, start: "top 85%", once: true } });
      }
      return () => cleanups.forEach(cleanup => cleanup());
    });
    // Orb buttons' pointer-following cloud is handled site-wide by CardGlow (app/layout.tsx).
    return () => {
      cancelled = true;
      cancelAnimationFrame(anchorFrame);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("hashchange", onHashChange);
      scope.removeEventListener("toggle", onDetailsToggle, true);
      media.revert();
      document.removeEventListener("click", navigate);
    };
  }, []);
  return <div ref={root} className="landing">{children}</div>;
}
