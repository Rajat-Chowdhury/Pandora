import { Avatar, Style } from "@dicebear/core";
import voxelArt from "@dicebear/styles/voxel-art.json";
import voxelBot from "@dicebear/styles/voxel-bot.json";
import { isAvatar } from "@/lib/avatar";

// Drawn on the server so the style data (≈160 KB) never ships to the browser. Same seed, same picture, so cache forever.
const STYLES = { "voxel-art": new Style(voxelArt), "voxel-bot": new Style(voxelBot) };

export async function GET(_: Request, { params }: RouteContext<"/avatar/[style]/[seed]">) {
  const { style, seed } = await params;
  if (!isAvatar(`${style}/${seed}`)) return new Response(null, { status: 404 });
  const svg = new Avatar(STYLES[style as keyof typeof STYLES], { seed }).toString();
  return new Response(svg, {
    headers: {
      "content-type": "image/svg+xml",
      "cache-control": "public, max-age=31536000, immutable",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
