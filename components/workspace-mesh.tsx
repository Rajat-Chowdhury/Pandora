"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { MeshGradient, StaticMeshGradient } from "@paper-design/shaders-react";
import { WORKSPACE_MESH_COLORS } from "@/lib/workspace-palette";

export default function WorkspaceMesh({ animated = true }: { animated?: boolean }) {
  const [supported, setSupported] = useState(false);
  const [still] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches); // client-only (dynamic, ssr: false)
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
      gsap.fromTo(mesh.current, { scale: 1.06, xPercent: -1, yPercent: 0.8 }, {
        scale: 1.08, xPercent: 1, yPercent: -0.8, duration: 16, ease: "sine.inOut", yoyo: true, repeat: -1,
      });
    });
    return () => media.revert();
  }, [animated, supported]);
  // D-120: the full-screen mesh flows (Paper's animated MeshGradient) unless motion is off or reduced; then the approved still mesh.
  const moving = animated && !still;
  return <div ref={detectWebGL} data-mesh-field data-mesh-moving={moving} className="absolute inset-0">{supported && moving ? <MeshGradient width="100%" height="100%" colors={WORKSPACE_MESH_COLORS}
    distortion={0.8} swirl={0.12} speed={0.2} grainMixer={0} grainOverlay={0.045}
    minPixelRatio={1} maxPixelCount={1500000} /> : supported && <StaticMeshGradient width="100%" height="100%" colors={WORKSPACE_MESH_COLORS}
    positions={2} waveX={0.25} waveXShift={0.6} waveY={0.2} waveYShift={0.21}
    mixing={0.72} grainOverlay={0.045} grainMixer={0} rotation={270}
    minPixelRatio={1} maxPixelCount={1500000} />}</div>;
}
