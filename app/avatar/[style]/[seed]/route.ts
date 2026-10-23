import { Avatar, Style } from "@dicebear/core";
import gaze from "@dicebear/styles/gaze.json";
import { isAvatar } from "@/lib/avatar";

// Drawn on the server so style data never ships to the browser. Same seed, same picture, so cache forever.
const styleData = new Style(gaze);

export async function GET(request: Request, { params }: RouteContext<"/avatar/[style]/[seed]">) {
  const { style, seed } = await params;
  if (!isAvatar(`${style}/${seed}`)) return new Response(null, { status: 404 });
  const svg = new Avatar(styleData, {
    seed, backgroundColor: ["ffe3ea", "e3edff", "e2f5e9", "fdf1d4", "efe6ff"], animationVariant: new URL(request.url).searchParams.get("static") === "1" ? "none" : "slow",
  }).toString();
  return new Response(svg, {
    headers: {
      "content-type": "image/svg+xml",
      "cache-control": "public, max-age=31536000, immutable",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
