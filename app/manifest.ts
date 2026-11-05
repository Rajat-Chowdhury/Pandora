import type { MetadataRoute } from "next";
import { color } from "@/lib/color-tokens";

// Installable PWA + Web Share Target (FR-4, D-05/D-06): on Android, "Share → Pandora" opens /share.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pandora",
    short_name: "Pandora",
    description: "A graph of your design inspirations.",
    start_url: "/app",
    display: "standalone",
    background_color: color.canvas,
    theme_color: color.canvas,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: { action: "/share", method: "GET", params: { title: "title", text: "text", url: "url" } },
  };
}
