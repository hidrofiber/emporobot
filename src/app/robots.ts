import type { MetadataRoute } from "next";
import { isPagesExport } from "@/lib/indexing";
import { CANONICAL_ORIGIN } from "@/lib/site";

export const dynamic = "force-static";

/**
 * GitHub Pages bleibt vollständig gesperrt.
 * Auf emporobot.com dürfen Crawler lesen. Beispielinserate und die Live-Shell
 * stehen nicht in der Sitemap und tragen noindex; echte Inserats-URLs bleiben erlaubt.
 */
export default function robots(): MetadataRoute.Robots {
  if (isPagesExport()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${CANONICAL_ORIGIN}/sitemap.xml`,
  };
}
