"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { MeshGradient, StaticMeshGradient } from "@paper-design/shaders-react";
import { WORKSPACE_MESH_COLORS, WORKSPACE_AMBIENT_COLORS } from "@/lib/workspace-palette";

export default function WorkspaceMesh({ animated = true, dock = false, sampleable = false }: { animated?: boolean; dock?: boolean; sampleable?: boolean }) {
  const [supported, setSupported] = useState(false);
  const [still, setStill] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches); // client-only (dynamic, ssr: false)
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = (event: MediaQueryListEvent) => setStill(event.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  const mesh = useRef<HTMLDivElement | null>(null);
  const detectWebGL = useCallback((element: HTMLDivElement | null) => {
    mesh.current = element;
    if (!element) return;
    const gl = document.createElement("canvas").getContext("webgl2");
    setSupported(Boolean(gl));
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }, []);
  useLayoutEffect(() => {
    if (!animated || !supported) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(mesh.current, { scale: dock ? 1.12 : 1.06, xPercent: dock ? -3 : -1, yPercent: dock ? 6 : 0.8 }, {
        scale: dock ? 1.22 : 1.08, xPercent: dock ? 3 : 1, yPercent: dock ? -6 : -0.8, duration: dock ? 3 : 16, ease: "sine.inOut", yoyo: true, repeat: -1,
      });
    });
    return () => media.revert();
  }, [animated, supported, dock]);
  // Ambient states freeze the same field for reduced motion; the dock retains its approved still mesh.
  const moving = animated && !still;
  return <div ref={detectWebGL} data-mesh-field data-mesh-moving={moving} className="absolute inset-0">{supported && (!dock || moving) ? <MeshGradient width="100%" height="100%" colors={dock ? WORKSPACE_MESH_COLORS : WORKSPACE_AMBIENT_COLORS}
    webGlContextAttributes={sampleable ? { preserveDrawingBuffer: true } : undefined}
    distortion={0.8} swirl={dock ? 0.35 : 0.12} speed={moving ? dock ? 1.2 : 0.2 : 0} frame={!moving ? 18000 : undefined} grainMixer={0} grainOverlay={0}
    minPixelRatio={1} maxPixelCount={dock ? 400000 : 1500000} /> : supported && <StaticMeshGradient width="100%" height="100%" colors={WORKSPACE_MESH_COLORS}
    positions={2} waveX={0.25} waveXShift={0.6} waveY={0.2} waveYShift={0.21}
    mixing={0.72} grainOverlay={0} grainMixer={0} rotation={270}
    minPixelRatio={1} maxPixelCount={1500000} />}<span aria-hidden className="gradient-grain landing-grain"/></div>;
}
