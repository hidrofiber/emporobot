import { routing } from "@/i18n/routing";
import { isDraftLegalPath } from "@/lib/legal/draft";

export const INDEX_ROBOTS = { index: true, follow: true } as const;
export const NOINDEX_ROBOTS = { index: false, follow: false } as const;

/** Live-Shell ohne eigene Datei: nicht indexieren, Links zu Inseraten trotzdem folgen. */
export const LISTING_SHELL_ROBOTS = { index: false, follow: true } as const;

/**
 * Nicht öffentliche Pfade, ohne Locale.
 * Admin, Konto, Anmelden, Registrieren, Passwort, Auth, Nachrichten,
 * Inserat-Assistent, Warteliste, Beispiele, Kartenmuster, Kaufanfrage.
 * Das Meldeformular hat keine eigene URL; der Status bleibt auf /kontakt.
 * Fehlerseiten setzen NOINDEX_ROBOTS direkt, sie haben keinen festen Pfad.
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

/** Öffentliche Seiten ohne Locale. Inserate und Kategorien hängt die Sitemap an. */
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

/** /admin und /de/admin bzw. /en/admin. Bleibt die kurze Form, ohne /kontakt zu treffen. */
export const ADMIN_ROBOTS_DISALLOW = ["/admin", "/*/admin"] as const;

const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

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

export function robotsForPath(input: string) {
  const path = normalizeIndexPath(input);
  if (isDraftLegalPath(path)) return NOINDEX_ROBOTS;
  if (isListingShell(path)) return LISTING_SHELL_ROBOTS;
  if (isPrivatePath(path)) return NOINDEX_ROBOTS;
  return INDEX_ROBOTS;
}

export function isIndexablePath(input: string) {
  return robotsForPath(input).index;
}

/**
 * Disallow für robots.txt.
 * /konto als reines Präfix würde /kontakt mitsperren, /karte würde /kategorie treffen.
 * Deshalb enden die Regeln an der Segmentgrenze ($ oder /).
 */
export function robotsDisallowPaths() {
  const rules: string[] = [...ADMIN_ROBOTS_DISALLOW];
  for (const prefix of PRIVATE_PREFIXES) {
    if (prefix === "/admin") continue;
    rules.push(`${prefix}$`, `${prefix}/`, `/*${prefix}$`, `/*${prefix}/`);
  }
  return rules;
}

function escapeRegex(value: string) {
  return value.replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
}

/** Google-ähnliche Regel: * ist beliebig, $ ist das Ende, sonst ein Präfix. */
export function robotsRuleMatches(rule: string, urlPath: string) {
  const path = urlPath.split(/[?#]/, 1)[0] || "/";
  const end = rule.endsWith("$");
  const body = end ? rule.slice(0, -1) : rule;
  const source = `^${body.split("*").map(escapeRegex).join(".*")}${end ? "$" : ""}`;
  return new RegExp(source).test(path);
}

export function isRobotsDisallowed(urlPath: string, rules = robotsDisallowPaths()) {
  return rules.some((rule) => robotsRuleMatches(rule, urlPath));
}
