import { cn } from "@/lib/utils";

const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/thumbs/`;
export const thumbSrc = (path: string) => STORAGE + path;

/** Stored thumbnail, a remote preview image, or the generated placeholder (D-12). */
export function LinkThumb({ path, src, host, className }: { path?: string | null; src?: string | null; host: string; className?: string }) {
  const url = path ? STORAGE + path : src;
  return (
    <div className={cn("relative aspect-[1.6] overflow-hidden rounded-lg border bg-card", className)}>
      {url ? (
        // Stored thumbnails load in CORS mode like the canvas's, so the card reuses the copy the graph already fetched.
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary remote/storage images; no optimizer needed
        <img src={url} alt="" referrerPolicy="no-referrer" crossOrigin={path ? "anonymous" : undefined} decoding="async" className="size-full object-cover" />
      ) : (
        // shortcut: plain-text placeholder until the ASCII renderer lands in Phase 5
        <div aria-hidden className="flex size-full items-center justify-center font-mono text-xs text-muted-foreground">
          {`[ ${host.replace(/^www\./, "")} ]`}
        </div>
      )}
    </div>
  );
}
