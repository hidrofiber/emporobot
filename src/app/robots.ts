import type { MetadataRoute } from "next";
import { ADMIN_ROBOTS_DISALLOW } from "@/lib/admin/indexing";
import { CANONICAL_ORIGIN } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: [...ADMIN_ROBOTS_DISALLOW] },
    sitemap: `${CANONICAL_ORIGIN}/sitemap.xml`,
  };
}
