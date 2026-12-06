import { isAdminPath } from "@/lib/analytics/admin-path";
import { NOINDEX_ROBOTS } from "@/lib/indexing";

/** noindex über Metadata und den X-Robots-Tag in deploy/ionos/.htaccess. robots.txt lässt den Pfad zu, damit Crawler das noindex lesen. */
export const adminRobots = NOINDEX_ROBOTS;

export function isAdminSitemapCandidate(path: string) {
  return isAdminPath(path) || path === "/admin" || path.startsWith("/admin/");
}
