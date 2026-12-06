import { routing } from "@/i18n/routing";
import { EXAMPLE_LISTING_ID } from "@/lib/listing-redirects";
import { isDraftLegalPath } from "@/lib/legal/draft";

export { EXAMPLE_LISTING_ID };

export const INDEX_ROBOTS = { index: true, follow: true } as const;
export const NOINDEX_ROBOTS = { index: false, follow: false } as const;

/** Nicht indexieren, Links trotzdem folgen: Live-Shell und Beispielinserate. */
export const LISTING_SHELL_ROBOTS = { index: false, follow: true } as const;

/**
 * Nicht öffentliche Pfade, ohne Locale.
 * Admin, Konto, Anmelden, Registrieren, Passwort, Auth, Nachrichten,
 * Inserat-Assistent, Warteliste, Beispiele, Kartenmuster, Kaufanfrage.
 * Das Meldeformular hat keine eigene URL; der Status bleibt auf /kontakt.
 * Fehlerseiten setzen NOINDEX_ROBOTS und einen X-Robots-Tag in der .htaccess.
 */
export const PRIVATE_PREFIXES = [
  "/admin",
  "/konto",
  "/anmelden",
  "/registrieren",
  "/passwort-vergessen",
  "/passwort-zuruecksetzen",
  "/auth",
  "/nachrichten",
  "/inserat",
  "/waitlist",
  "/beispiele",
  "/karte",
  "/anfrage",
] as const;

/** Öffentliche Seiten ohne Locale. Kategorien hängt die Sitemap an. Die Sprachwahl / nicht. */
export const PUBLIC_STATIC_PATHS = [
  "",
  "/suche",
  "/kontakt",
  "/impressum",
  "/datenschutz",
  "/agb",
  "/ueber-uns",
  "/fuer-haendler",
  "/versand-und-zoll",
  "/hilfe",
] as const;

/**
 * IDs aus dem Beispielkatalog. Lesbare Pfade echter Inserate
 * (Titel-Slug plus kurze ID) sind keine Beispiel-IDs und bleiben indexierbar.
 */

const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

/**
 * GitHub Pages setzt NEXT_PUBLIC_BASE_PATH (/emporobot) oder eine github.io-URL.
 * Der IONOS-Build lässt den Base-Path leer und zielt auf emporobot.com.
 */
export function isPagesExport() {
  const base = process.env.NEXT_PUBLIC_BASE_PATH?.trim() ?? "";
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").toLowerCase();
  return (base !== "" && base !== "/") || site.includes("github.io");
}

/** Pfad ohne Query, Locale und Slash am Ende. Die Startseite ist "". */
export function normalizeIndexPath(input: string) {
  const raw = (input.split(/[?#]/, 1)[0] ?? "").trim();
  let path = raw.startsWith("/") ? raw : `/${raw}`;
  path = path.replace(LOCALE_PREFIX, "") || "/";
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "/" ? "" : path;
}

export function isPrivatePath(input: string) {
  const path = normalizeIndexPath(input);
  if (!path) return false;
  return PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function isListingShell(input: string) {
  return normalizeIndexPath(input) === "/angebot";
}

export function listingIdFromPath(input: string) {
  const match = normalizeIndexPath(input).match(/^\/angebot\/([^/]+)$/);
  return match?.[1] ?? null;
}

/** Beispielkatalog nie. Lesbare Slugs und andere UUIDs können indexiert werden. */
export function isIndexableListing(id: string) {
  return !isSampleListing(id);
}

/** Inserat aus dem Beispielkatalog (kind "example"). Echte DB-IDs sind es nicht. */
export function isSampleListing(id: string) {
  return EXAMPLE_LISTING_ID.test(id);
}

export function robotsForPath(input: string) {
  if (isPagesExport()) return NOINDEX_ROBOTS;
  const path = normalizeIndexPath(input);
  if (isDraftLegalPath(path)) return NOINDEX_ROBOTS;
  if (isListingShell(path)) return LISTING_SHELL_ROBOTS;
  const listingId = listingIdFromPath(path);
  if (listingId && !isIndexableListing(listingId)) return LISTING_SHELL_ROBOTS;
  if (isPrivatePath(path)) return NOINDEX_ROBOTS;
  return INDEX_ROBOTS;
}

export function isIndexablePath(input: string) {
  return robotsForPath(input).index;
}
