"use client";

import { useId, useLayoutEffect, useRef } from "react";
import gsap from "gsap";

// Matching X coordinates keep the shore anchored while its peaks rise and fall.
const shores = [
  "M -80 160 C 40 100 100 145 220 120 S 400 170 520 125 S 700 90 820 130 S 1000 160 1080 110 L 1080 360 L -80 360 Z",
  "M -80 125 C 40 165 100 105 220 145 S 400 95 520 140 S 700 165 820 110 S 1000 100 1080 145 L 1080 360 L -80 360 Z",
  "M -80 145 C 40 115 100 165 220 130 S 400 145 520 110 S 700 140 820 150 S 1000 110 1080 125 L 1080 360 L -80 360 Z",
];

export function DockGlow({ animated }: { animated: boolean }) {
  const id = useId();
  const field = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    if (!animated) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      field.current?.querySelectorAll("[data-wave]").forEach((path, layer) => {
        const tide = gsap.timeline({ repeat: -1, defaults: { duration: [3.8, 2.7, 3.3][layer], ease: "sine.inOut" } });
        for (let step = 1; step <= shores.length; step++) {
          tide.to(path, { attr: { d: shores[(layer + step) % shores.length] } });
        }
      });
    });
    return () => media.revert();
  }, [animated]);
  return <svg ref={field} data-dock-glow viewBox="0 0 1000 320" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-0`} x1="0" y1="0" x2="1" y2="0.6">
        <stop stopColor="var(--workspace-blue)" />
        <stop offset="0.5" stopColor="var(--workspace-pink)" />
        <stop offset="1" stopColor="var(--workspace-coral)" />
      </linearGradient>
      <radialGradient id={`${id}-1`} cx="0.65" cy="0.8" r="0.65">
        <stop stopColor="var(--workspace-coral)" />
        <stop offset="0.5" stopColor="var(--workspace-coral)" stopOpacity="0.7" />
        <stop offset="1" stopColor="var(--workspace-coral)" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-2`} cx="0.25" cy="0.7" r="0.65">
        <stop stopColor="var(--workspace-pink)" />
        <stop offset="0.55" stopColor="var(--workspace-blue)" stopOpacity="0.7" />
        <stop offset="1" stopColor="var(--workspace-blue)" stopOpacity="0" />
      </radialGradient>
    </defs>
    {shores.map((d, layer) => <path key={layer} data-wave={layer} d={d}
      transform={`translate(0 ${layer * 14})`} opacity={layer === 0 ? 0.75 : 0.6} fill={`url(#${id}-${layer})`} />)}
  </svg>;
}
