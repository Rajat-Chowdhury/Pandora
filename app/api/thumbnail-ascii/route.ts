import sharp from "sharp";
import { cacheLife } from "next/cache";
import { asciiSvg } from "@/lib/ascii";
import { safeFetch } from "@/lib/safe-fetch";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

async function preview(path: string) {
  "use cache";
  cacheLife("days");
  const image = await safeFetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/thumbs/${path}`, { maxBytes: 8_000_000, timeoutMs: 5000 });
  const { data, info } = await sharp(image.body, { limitInputPixels: 40_000_000 })
    .resize(60, 38, { fit: "cover" }).flatten({ background: "white" }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  // Raster ASCII is much smaller than shipping hundreds of SVG text elements to each card.
  return (await sharp(Buffer.from(asciiSvg(data, info.width, info.height, path))).webp({ quality: 75 }).toBuffer()).toString("base64");
}

export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("path") ?? "";
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i.test(path)) return new Response(null, { status: 400 });
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return new Response(null, { status: 401 });
  if (!path.startsWith(`${userId}/`)) return new Response(null, { status: 403 });
  if (!rateLimit(`ascii:${userId}`, 240, 60_000)) return new Response(null, { status: 429 });
  try {
    return new Response(Buffer.from(await preview(path), "base64"), { headers: {
      "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
