import type { MetadataRoute } from "next";
import { getBasePath } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const base = getBasePath();
  const icon = (file: string) => `${base}/icons/${file}`;

  return {
    name: "Emporobot",
    short_name: "Emporobot",
    description: "Roboter kaufen und verkaufen. Neu und gebraucht. Weltweit, direkt zwischen Käufern und Verkäufern.",
    start_url: `${base}/de/`,
    display: "standalone",
    background_color: "#0A0A09",
    theme_color: "#0A0A09",
    icons: [
      { src: icon("android-192.png"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: icon("android-512.png"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: icon("android-maskable-192.png"), sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: icon("android-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
