import type { Locale } from "@/i18n/routing";
import { getBasePath } from "@/lib/site";

/** `/de/admin/` bzw. mit basePath `/emporobot/de/admin/`. */
export function adminHref(locale: Locale, basePath = getBasePath()) {
  const prefix = basePath.replace(/\/$/, "");
  return `${prefix}/${locale}/admin/`;
}
