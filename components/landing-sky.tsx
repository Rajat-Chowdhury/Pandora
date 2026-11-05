"use client";

import { useEffect, useState } from "react";
import WaylumeBackground from "@/components/waylume-background";

// Software renderers (no real GPU) can't afford even one frame of the Waylume raymarch.
function softwareGpu() {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return true;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
}

/**
 * The hero sky (D-421). D-422: without a real GPU it shows a captured still image; with one, Waylume runs and
 * freezes on its current frame if it holds the page under ~30 fps.
 */
export function LandingSky() {
  const [mode, setMode] = useState<"pending" | "image" | "live" | "still">("pending");
  useEffect(() => {
    let frame = 0, start = 0, frames = 0;
    // Watch a short window after the engine's own half-resolution step has had time to kick in.
    const tick = (t: number) => {
      if (!start) start = t + 1500;
      else if (t > start) frames++;
      if (t - start < 2000) { frame = requestAnimationFrame(tick); return; }
      if (frames < 60) setMode("still");
    };
    const restart = () => { start = 0; frames = 0; }; // a hidden tab stalls frames without being slow
    frame = requestAnimationFrame(() => {
      if (softwareGpu()) return setMode("image");
      setMode("live");
      document.addEventListener("visibilitychange", restart);
      frame = requestAnimationFrame(tick);
    });
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", restart); };
  }, []);
  return <div className="landing-sky" data-sky={mode} aria-hidden>
    {mode === "image"
      // eslint-disable-next-line @next/next/no-img-element -- decorative full-bleed still; regenerate if the Waylume export changes.
      ? <img src="/product/landing-sky.jpg" alt="" className="absolute inset-0 size-full object-cover"/>
      : mode !== "pending" && <WaylumeBackground paused={mode === "still"}/>}
  </div>;
}
