"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { asciiThumbSrc, fallbackAsciiSrc } from "@/lib/ascii";

const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/thumbs/`;
export const thumbSrc = (path: string) => STORAGE + path;

/** ASCII first; the real thumbnail replaces it after decoding. */
export function LinkThumb({ path, src, host, seed, className }: { path?: string | null; src?: string | null; host: string; seed?: string; className?: string }) {
  const url = path ? thumbSrc(path) : src;
  return <div className={cn("relative aspect-[1.6] overflow-hidden rounded-lg border bg-card", className)}>
    <Img key={url ?? host} url={url} path={path} seed={path ?? seed ?? src ?? host} />
  </div>;
}

function Img({ url, path, seed }: { url?: string | null; path?: string | null; seed: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sampleFailed, setSampleFailed] = useState(false);
  return <>
    {/* eslint-disable @next/next/no-img-element -- arbitrary stored/remote images and generated ASCII */}
    {!loaded && <img alt="" aria-hidden data-ascii-thumbnail src={path && !sampleFailed ? asciiThumbSrc(path) : fallbackAsciiSrc(seed)}
      onError={() => setSampleFailed(true)}
      className="absolute inset-0 size-full object-cover" style={{ backgroundImage: `url("${fallbackAsciiSrc(seed)}")`, backgroundSize: "cover" }} />}
    {url && !failed && <img src={url} alt="" referrerPolicy="no-referrer" crossOrigin={path ? "anonymous" : undefined}
      decoding="async" fetchPriority="high" onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
      className={cn("size-full object-cover transition-opacity duration-150 motion-reduce:transition-none", loaded ? "opacity-100" : "opacity-0")} />}
    {/* eslint-enable @next/next/no-img-element */}
  </>;
}
