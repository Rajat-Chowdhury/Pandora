"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

const Surface = dynamic(() => import("./bubble-surface"), { ssr: false });

/** Decorative sphere close-up; CSS preserves the approved footer horizon if WebGL cannot start. */
export function LandingBubble() {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false);
  const [still, setStill] = useState(true);
  const [ready, setReady] = useState(false);
  const onReady = useCallback((value: boolean) => setReady(value), []);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(preference.matches);
    update();
    preference.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) => { setVisible(entry.isIntersecting); if (entry.isIntersecting) setSeen(true); });
    observer.observe(box.current!);
    return () => { preference.removeEventListener("change", update); observer.disconnect(); };
  }, []);
  return <div ref={box} className="landing-arc landing-bubble" aria-hidden="true" data-bubble-moving={visible && ready && !still} data-bubble-ready={ready} style={{ pointerEvents: "none" }}>
    {seen && <Surface still={still || !visible} onReady={onReady} />}
  </div>;
}
