"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { asciiThumbSrc, fallbackAsciiSrc } from "@/lib/ascii";

const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/thumbs/`;
export const thumbSrc = (path: string) => STORAGE + path;

/** ASCII first; the real thumbnail replaces it after decoding. */
export function LinkThumb({ path, src, host, seed, className, onReady }: { path?: string | null; src?: string | null; host: string; seed?: string; className?: string; onReady?: (image: HTMLImageElement | HTMLVideoElement) => void }) {
  const url = path ? thumbSrc(path) : src;
  return <div className={cn("relative aspect-[1.6] overflow-hidden rounded-lg border bg-card", className)}>
    {url && /\.(mp4|webm)(?:[?#]|$)/i.test(url) ? <VideoPreview key={url} url={url} seed={seed ?? host} onReady={onReady} /> : <Img key={url ?? host} url={url} path={path} seed={path ?? seed ?? src ?? host} onReady={onReady} />}
  </div>;
}

function Img({ url, path, seed, onReady }: { url?: string | null; path?: string | null; seed: string; onReady?: (image: HTMLImageElement) => void }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sampleFailed, setSampleFailed] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const element = image.current;
    if (!url || !element) return;
    let current = true;
    // Cached images and inert illustrations can finish loading before React receives load.
    void element.decode().then(() => {
      if (current) { setLoaded(true); onReady?.(element); }
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [url, onReady]);
  return <>
    {/* eslint-disable @next/next/no-img-element -- arbitrary stored/remote images and generated ASCII */}
    {!loaded && <img alt="" aria-hidden data-ascii-thumbnail src={path && !sampleFailed ? asciiThumbSrc(path) : fallbackAsciiSrc(seed)}
      onError={() => setSampleFailed(true)}
      className="absolute inset-0 size-full object-cover" style={{ backgroundImage: `url("${fallbackAsciiSrc(seed)}")`, backgroundSize: "cover" }} />}
    {url && !failed && <img ref={image} src={url} alt="" referrerPolicy="no-referrer" crossOrigin={path ? "anonymous" : undefined}
      decoding="async" fetchPriority="high" onError={() => setFailed(true)}
      className={cn("size-full object-cover transition-opacity duration-150 motion-reduce:transition-none", loaded ? "opacity-100" : "opacity-0")} />}
    {/* eslint-enable @next/next/no-img-element */}
  </>;
}

/** The public collection uses video previews; seek one frame without autoplaying or downloading the whole graph. */
function VideoPreview({ url, seed, onReady }: { url: string; seed: string; onReady?: (image: HTMLVideoElement) => void }) {
  const [requested, setRequested] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setRequested(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!requested || loaded || failed) return;
    const timer = setTimeout(() => setFailed(true), 15000);
    return () => clearTimeout(timer);
  }, [requested, loaded, failed]);
  return <>
    {!loaded && <Img seed={seed} />}
    {requested && !failed && <video src={url} muted playsInline preload="auto" aria-label="Reference thumbnail" data-video-thumbnail
      onLoadedData={event => { setLoaded(true); onReady?.(event.currentTarget); }} onError={() => setFailed(true)}
      className={cn("absolute inset-0 size-full object-cover", loaded ? "opacity-100" : "opacity-0")} />}
    {requested && !loaded && <span className="absolute inset-x-0 bottom-0 bg-card/90 px-2 py-1 text-center text-xs text-muted-foreground">{failed ? "Preview unavailable" : "Loading preview…"}</span>}
  </>;
}
