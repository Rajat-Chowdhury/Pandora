"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });

/** Shared recovery screen uses the same controls and empty-canvas mesh as the app. */
export function ErrorScreen({ code = "Something went wrong", title = "A connection broke.", message = "Try again to reconnect, or head back to your graph.", onRetry }: { code?: string; title?: string; message?: string; onRetry?: () => void }) {
  const screen = useRef<HTMLElement>(null);
  useEffect(() => {
    if (code !== "404") return;
    const probe = document.createElement("canvas");
    probe.width = 3; probe.height = 1;
    const context = probe.getContext("2d", { willReadFrequently: true });
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let sampled = false;
    const sample = () => {
      if (document.hidden || (preference.matches && sampled)) return;
      const canvas = screen.current?.querySelector(".workspace-aura canvas");
      if (!(canvas instanceof HTMLCanvasElement) || !context || !canvas.width) return;
      // A three-pixel diffuse reflection uses the actual lower mesh, not an independent colour animation.
      context.clearRect(0, 0, 3, 1);
      context.drawImage(canvas, 0, canvas.height * .55, canvas.width, canvas.height * .4, 0, 0, 3, 1);
      const pixels = context.getImageData(0, 0, 3, 1).data;
      if (!pixels.some((value, index) => index % 4 === 3 && value > 0)) return;
      for (let i = 0; i < 3; i++) {
        const [r, g, b, a] = pixels.slice(i * 4, i * 4 + 4);
        screen.current?.style.setProperty(`--error-edge-${i}`, `rgba(${r}, ${g}, ${b}, ${a / 255 * .55})`);
      }
      sampled = true;
    };
    const reset = () => { sampled = false; sample(); };
    const timer = setInterval(sample, 200);
    window.addEventListener("resize", reset);
    preference.addEventListener("change", reset);
    sample();
    return () => { clearInterval(timer); window.removeEventListener("resize", reset); preference.removeEventListener("change", reset); };
  }, [code]);
  return <main ref={screen} className="error-screen">
    <div aria-hidden="true" className="workspace-aura workspace-empty-aura pointer-events-none absolute -z-10"><WorkspaceMesh sampleable={code === "404"} /></div>
    <div className="error-screen-content">
      <Link href="/" aria-label="Pandora home" className="inline-block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-ring"><span aria-hidden className="brand-icon block size-14" /></Link>
      <p className={code === "404" ? "error-code-glass font-heading font-normal" : "font-mono text-xs uppercase tracking-widest text-muted-foreground"}>{code}</p>
      <h1 className="text-3xl leading-tight tracking-tight sm:text-4xl">{title}</h1>
      <p className="max-w-sm text-sm leading-6 text-muted-foreground">{message}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-3">
        {onRetry && <Button variant="brand" size="brand-lg" onClick={onRetry}>Try again</Button>}
        <Button asChild variant="brand-outline" size="brand-lg"><Link href="/app">Back to your graph</Link></Button>
      </div>
    </div>
  </main>;
}
