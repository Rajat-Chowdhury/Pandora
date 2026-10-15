import type { MetadataRoute } from "next";

// Installable PWA + Web Share Target (FR-4, D-05/D-06): on Android, "Share → DesignKit" opens /share.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DesignKit",
    short_name: "DesignKit",
    description: "A graph of your design inspirations.",
    start_url: "/app",
    display: "standalone",
    background_color: "#121211",
    theme_color: "#121211",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: { action: "/share", method: "GET", params: { title: "title", text: "text", url: "url" } },
  };
}
