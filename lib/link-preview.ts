import "server-only";
import ogs from "open-graph-scraper";
import sharp from "sharp";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { AiImage } from "./ai";
import { pageScrub } from "./page-text";
import { safeFetch } from "./safe-fetch";
import { wrappedImage } from "./url";
import { imageColours, imagePalette } from "./ascii";

export type Preview = { title: string; description: string; image: string | null; favicon: string | null; siteName: string; keywords: string[]; /** Headings + opening text, for AI tagging. */ text: string };

const clip = (s: string | undefined, n: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const absolute = (href: string | undefined, base: URL) => {
  try {
    return href ? new URL(href, base).href : null;
  } catch {
    return null;
  }
};

/** Title, description, image and favicon for a page. Never throws — falls back to the hostname. */
export async function getPreview(url: URL): Promise<Preview> {
  const fallback: Preview = { title: url.hostname, description: "", image: null, favicon: null, siteName: url.hostname, keywords: [], text: "" };
  try {
    const page = await safeFetch(url.href, { accept: "text/html,application/xhtml+xml,image/*;q=0.8" });
    if (page.contentType.startsWith("image/")) return { ...fallback, title: url.pathname.split("/").pop() || url.hostname, image: page.url.href };
    if (!page.contentType.includes("html")) return fallback;

    const html = page.body.toString("utf8");
    const { result } = await ogs({
      html,
      customMetaTags: [{ multiple: false, property: "keywords", fieldName: "keywords" }],
    });
    const keywords = String(result.customMetaTags?.keywords ?? "")
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean)
      .slice(0, 10);

    return {
      title: clip(result.ogTitle ?? result.twitterTitle ?? result.dcTitle, 300) || url.hostname,
      description: clip(result.ogDescription ?? result.twitterDescription ?? result.dcDescription, 1000),
      image: absolute(result.ogImage?.[0]?.url ?? result.twitterImage?.[0]?.url, page.url),
      favicon: absolute(result.favicon, page.url),
      siteName: clip(result.ogSiteName, 120) || url.hostname.replace(/^www\./, ""),
      keywords,
      text: pageScrub(html),
    };
  } catch {
    return fallback;
  }
}

const IMAGE_TYPES = "image/avif,image/webp,image/png,image/jpeg,image/gif";

/** A preview image's bytes, or the image a broken OG generator wraps. Null when neither is a usable raster image. */
async function fetchImage(imageUrl: string): Promise<Buffer | null> {
  for (const url of [imageUrl, wrappedImage(imageUrl)]) {
    if (!url) continue;
    const img = await safeFetch(url, { maxBytes: 8_000_000, timeoutMs: 8000, accept: IMAGE_TYPES }).catch(() => null);
    if (img?.contentType.startsWith("image/") && !img.contentType.includes("svg")) return img.body; // SVG can reference external resources
  }
  return null;
}

/**
 * A small JPEG of a page's preview image for the AI to look at (D-153): design links are visual, and a title like
 * "Working on a new site showreel" says little. 512px keeps it to roughly 200 extra tokens. Null when there's no usable image.
 */
export async function aiScreenshot(imageUrl: string | null | undefined): Promise<AiImage | null> {
  if (!imageUrl) return null;
  try {
    const body = await fetchImage(imageUrl);
    if (!body) return null;
    const jpg = await sharp(body, { limitInputPixels: 40_000_000 }).resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer();
    return { mediaType: "image/jpeg", data: jpg.toString("base64") };
  } catch {
    return null; // a video poster, a dead image, a timeout: tag from the text
  }
}

/**
 * Copies a remote image into our storage as a 640px WebP (D-13: no link rot, same-origin for the ASCII canvas).
 * Returns the storage path and up to five dominant colours for search (D-415), or null — the UI then shows the generated placeholder (D-12).
 */
export async function storeThumbnail(supabase: SupabaseClient<Database>, userId: string, itemId: string, imageUrl: string) {
  try {
    const key=process.env.SUPABASE_SECRET_KEY;
    if (!key) return null;
    const { data: item, error: ownershipError }=await supabase.from("items").select("id").eq("id",itemId).eq("user_id",userId).maybeSingle();
    if (ownershipError || !item) return null;
    const body = await fetchImage(imageUrl);
    if (!body) return null;
    const webp = await sharp(body, { limitInputPixels: 40_000_000 }).resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    if (webp.length>1_000_000) return null;
    const { data, info } = await sharp(webp).resize({ width: 64, height: 64, fit: "inside" }).flatten({ background: "white" }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
    const palette = imagePalette(data, info.width, info.height);
    const path = `${userId}/${itemId}-${palette.background.slice(1)}-${palette.foreground.slice(1)}.webp`;
    // Plain insert: each item id is a new path, and upsert would also need a SELECT policy on storage.objects.
    const admin=createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!,key,{ auth:{persistSession:false,autoRefreshToken:false} });
    const { error } = await admin.storage.from("thumbs").upload(path, webp, { contentType: "image/webp", cacheControl: "31536000" }) // one path per link, never rewritten;
    if (error) throw error;
    return { path, colors: imageColours(data, info.width, info.height) };
  } catch (err) {
    console.error("Thumbnail capture unavailable", err instanceof Error ? err.name : "error");
    return null;
  }
}
