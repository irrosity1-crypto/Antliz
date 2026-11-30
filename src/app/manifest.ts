import type { MetadataRoute } from "next";
import { APP_NAME, APP_SHORT_NAME, APP_TAGLINE } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_SHORT_NAME,
    description: APP_TAGLINE,
    id: "/",
    start_url: "/home?src=homescreen",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fff7fa",
    theme_color: "#ae311c",
    lang: "en",
    categories: ["lifestyle", "social", "photo"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Chat", url: "/chat?src=shortcut", icons: [{ src: "/icons/icon-96.png", sizes: "96x96" }] },
      { name: "Gallery", url: "/gallery?src=shortcut", icons: [{ src: "/icons/icon-96.png", sizes: "96x96" }] },
      { name: "Plans", url: "/plans?src=shortcut", icons: [{ src: "/icons/icon-96.png", sizes: "96x96" }] },
    ],
  };
}
