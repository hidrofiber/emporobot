import { getBasePath } from "@/lib/site";

/** Rückkehradresse für Google-OAuth. Origin und basePath kommen von außen, kein fester Host. */
export function authCallbackUrl(locale: string, place: { origin: string; basePath: string }) {
  const base = place.basePath.replace(/\/$/, "");
  const path = `${base}/${locale}/auth/callback/`;
  return new URL(path, place.origin).href;
}

export function browserAuthCallbackUrl(locale: string) {
  return authCallbackUrl(locale, {
    origin: window.location.origin,
    basePath: getBasePath(),
  });
}
