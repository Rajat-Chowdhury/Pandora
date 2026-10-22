"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { asciiThumbSrc, thumbnailPalette, type ThumbnailPalette } from "@/lib/ascii";
import { AsciiThumbnail } from "@/components/ascii-thumbnail";

const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/thumbs/`;
export const thumbSrc = (path: string) => STORAGE + path;

/** ASCII first; the real thumbnail replaces it after decoding. */
export function LinkThumb({ path, src, host, seed, className, onReady }: { path?: string | null; src?: string | null; host: string; seed?: string; className?: string; onReady?: (image: HTMLImageElement | HTMLVideoElement) => void }) {
  const url = path ? thumbSrc(path) : src;
  return <div className={cn("relative aspect-[1.6] overflow-hidden rounded-lg border bg-card", className)}>
    {url && /\.(mp4|webm)(?:[?#]|$)/i.test(url) ? <VideoPreview key={url} url={url} seed={seed ?? host} onReady={onReady} /> : <Img key={url ?? host} url={url} path={path} seed={seed ?? host} onReady={onReady} />}
  </div>;
}

function Img({ url, path, seed, onReady }: { url?: string | null; path?: string | null; seed: string; onReady?: (image: HTMLImageElement) => void }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [legacyPalette, setLegacyPalette] = useState<ThumbnailPalette>();
  const palette = thumbnailPalette(path) ?? legacyPalette;
  const image = useRef<HTMLImageElement>(null);
  const decoded = useEffectEvent((element: HTMLImageElement) => { setLoaded(true); onReady?.(element); });
  useEffect(() => {
    const element = image.current;
    if (!url || !element) return;
    let current = true;
    // Cached images and inert illustrations can finish loading before React receives load.
    void element.decode().then(() => {
      if (current) decoded(element);
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [url]);
  useEffect(() => {
    if (!path || thumbnailPalette(path)) return;
    const controller = new AbortController();
    // Older captures have no palette in their path; enrich the immediate neutral text without blocking it.
    void fetch(asciiThumbSrc(path), { signal: controller.signal }).then(res => res.ok ? res.json() : null).then(value => {
      if (value && /^#[0-9a-f]{6}$/i.test(value.background) && /^#[0-9a-f]{6}$/i.test(value.foreground)) setLegacyPalette(value);
    }).catch(() => {});
    return () => controller.abort();
  }, [path]);
  return <>
    {!loaded && <AsciiThumbnail seed={seed} palette={palette} />}
    {/* eslint-disable @next/next/no-img-element -- arbitrary stored/remote images */}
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
