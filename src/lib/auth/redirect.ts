import { getBasePath } from "@/lib/site";

/** Öffentliche Auth-Route mit Locale-Prefix, Base-Path und abschließendem Schrägstrich. */
export function authPageUrl(locale: string, slug: string, place: { origin: string; basePath: string }) {
  const base = place.basePath.replace(/\/$/, "");
  const path = `${base}/${locale}/${slug.replace(/^\/|\/$/g, "")}/`;
  return new URL(path, place.origin).href;
}

/** Rückkehradresse für Google-OAuth. Origin und basePath kommen von außen, kein fester Host. */
export function authCallbackUrl(locale: string, place: { origin: string; basePath: string }) {
  return authPageUrl(locale, "auth/callback", place);
}

export function browserAuthPageUrl(locale: string, slug: string) {
  return authPageUrl(locale, slug, {
    origin: window.location.origin,
    basePath: getBasePath(),
  });
}

export function browserAuthCallbackUrl(locale: string) {
  return browserAuthPageUrl(locale, "auth/callback");
}
