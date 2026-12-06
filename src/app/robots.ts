import type { MetadataRoute } from "next";
import { robotsDisallowPaths } from "@/lib/indexing";
import { CANONICAL_ORIGIN } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: robotsDisallowPaths() },
    sitemap: `${CANONICAL_ORIGIN}/sitemap.xml`,
  };
}
