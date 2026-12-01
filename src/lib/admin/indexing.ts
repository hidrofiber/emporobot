import { isAdminPath } from "@/lib/analytics/admin-path";

/** Dreifaches noindex: Metadata, robots.txt, X-Robots-Tag. */
export const adminRobots = { index: false, follow: false } as const;

/** Disallow für /admin und für jede Locale darunter. */
export const ADMIN_ROBOTS_DISALLOW = ["/admin", "/*/admin"] as const;

export function isAdminSitemapCandidate(path: string) {
  return isAdminPath(path) || path === "/admin" || path.startsWith("/admin/");
}
