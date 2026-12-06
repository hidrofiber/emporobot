import { isAdminPath } from "@/lib/analytics/admin-path";
import { ADMIN_ROBOTS_DISALLOW, NOINDEX_ROBOTS } from "@/lib/indexing";

/** Dreifaches noindex: Metadata, robots.txt und X-Robots-Tag in deploy/ionos/.htaccess. */
export const adminRobots = NOINDEX_ROBOTS;

export { ADMIN_ROBOTS_DISALLOW };

export function isAdminSitemapCandidate(path: string) {
  return isAdminPath(path) || path === "/admin" || path.startsWith("/admin/");
}
