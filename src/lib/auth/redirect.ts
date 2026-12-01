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

export const AUTH_NEXT_KEY = "emporobot-auth-next";

const NEXT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Nur lokale Konto- und Inserat-Pfade. Kein Schema, kein fremder Host. */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 240) return null;
  if (trimmed.startsWith("//") || trimmed.includes("\\") || trimmed.includes("://")) return null;
  let value = trimmed;
  try {
    value = decodeURIComponent(trimmed);
  } catch {
    return null;
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://") || value.includes("\0")) {
    return null;
  }
  const offer = value.match(/^\/(?:(?:de|en)\/)?angebot\/?(\?[^#]*)?$/);
  if (offer) {
    const query = offer[1] ?? "";
    if (!query) return null;
    const params = new URLSearchParams(query.slice(1));
    const keys = [...params.keys()];
    if (keys.length !== 1 || keys[0] !== "slug") return null;
    const slug = params.get("slug") ?? "";
    if (!NEXT_UUID.test(slug)) return null;
    return `/angebot/?slug=${slug.toLowerCase()}`;
  }
  const match = value.match(/^\/(?:(?:de|en)\/)?(konto(?:\/(?:anfragen|daten))?|inserat)\/?(\?[^#]*)?$/);
  if (!match) return null;
  const path = `/${match[1]}/`;
  const query = match[2] ?? "";
  if (!query) return path;
  if (path !== "/inserat/") return null;
  const params = new URLSearchParams(query.slice(1));
  const keys = [...params.keys()];
  if (keys.length !== 1) return null;
  const key = keys[0];
  if (key !== "entwurf" && key !== "bearbeiten") return null;
  const id = params.get(key) ?? "";
  if (!NEXT_UUID.test(id)) return null;
  return `${path}?${key}=${id}`;
}

export function readStoredNext(storage: { getItem(key: string): string | null; removeItem(key: string): void }) {
  const value = safeNextPath(storage.getItem(AUTH_NEXT_KEY));
  storage.removeItem(AUTH_NEXT_KEY);
  return value;
}
