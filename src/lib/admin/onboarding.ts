import type { PasswordSetupError } from "./gate";

export const MIN_ADMIN_PASSWORD_LENGTH = 12;
export const ADMIN_TOTP_NAME = "Emporobot Admin";

export type AuthLink =
  | { kind: "none" }
  | { kind: "error" }
  | { kind: "implicit"; accessToken: string; refreshToken: string; type: "invite" | "recovery" }
  | { kind: "pkce"; code: string; type: string | null };

const STRIPPED_PARAMS = [
  "access_token",
  "refresh_token",
  "token_type",
  "token_hash",
  "expires_in",
  "expires_at",
  "code",
  "type",
  "error",
  "error_code",
  "error_description",
] as const;

/** Invite- und Recovery-Links aus Hash (Implicit) oder Query (PKCE). Fehlerlinks getrennt, ohne Rohtext. */
export function parseAuthLink(href: string): AuthLink {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { kind: "none" };
  }
  const hash = new URLSearchParams(url.hash.startsWith("#") ? url.hash.slice(1) : url.hash);
  const query = url.searchParams;
  if (hasAuthError(hash) || hasAuthError(query)) return { kind: "error" };

  const accessToken = hash.get("access_token") || query.get("access_token") || "";
  const refreshToken = hash.get("refresh_token") || query.get("refresh_token") || "";
  const tokenType = hash.get("type") || query.get("type");
  if (accessToken && refreshToken && (tokenType === "invite" || tokenType === "recovery")) {
    return { kind: "implicit", accessToken, refreshToken, type: tokenType };
  }

  const code = query.get("code");
  if (code) return { kind: "pkce", code, type: query.get("type") };
  return { kind: "none" };
}

function hasAuthError(params: URLSearchParams) {
  return Boolean(params.get("error") || params.get("error_code") || params.get("error_description"));
}

/** Query oder Hash enthält Auth-Parameter, auch wenn der Link unvollständig ist. */
export function hasAuthLinkArtifacts(href: string): boolean {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  const hash = new URLSearchParams(url.hash.startsWith("#") ? url.hash.slice(1) : url.hash);
  return STRIPPED_PARAMS.some((key) => url.searchParams.has(key) || hash.has(key));
}

/** Pfad behalten, Tokens und Code aus Query und Hash entfernen. */
export function stripAuthLink(href: string): string {
  const url = new URL(href);
  url.hash = "";
  for (const key of STRIPPED_PARAMS) url.searchParams.delete(key);
  const query = url.searchParams.toString();
  return `${url.pathname}${query ? `?${query}` : ""}`;
}

export type ReplaceableHistory = {
  state?: unknown;
  replaceState(data: unknown, unused: string, url?: string | URL | null): void;
};

export function clearAuthLink(history: ReplaceableHistory, href: string) {
  history.replaceState(history.state ?? null, "", stripAuthLink(href));
}

/** Bare `?code=` auf /admin ist der PKCE-Invite, oft ohne type. Andere Typen nur bei Recovery-Event. */
export function isOnboardingLink(type: string | null, recoveryEvent: boolean) {
  if (recoveryEvent) return true;
  if (type === "invite" || type === "recovery") return true;
  return type == null || type === "";
}

export function validateNewPassword(password: string, confirmation: string): Exclude<PasswordSetupError, "failed"> | null {
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) return "short";
  if (password !== confirmation) return "mismatch";
  return null;
}

export function passwordErrorField(error: PasswordSetupError | null): "password" | "confirm" | null {
  if (error === "mismatch") return "confirm";
  if (error === "short" || error === "failed") return "password";
  return null;
}

/**
 * Supabase liefert den QR-Code als Data-URI oder als SVG-Nutzlast.
 * Eine http(s)-Adresse wird verworfen, damit kein externer QR-Dienst entsteht.
 */
export function qrImageSrc(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /^https?:/i.test(trimmed)) return null;
  if (trimmed.startsWith("data:image/")) return trimmed;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`;
}

export function distributeOtp(current: string[], startIndex: number, raw: string): { values: string[]; focusIndex: number } {
  const values = current.map((value) => value.replace(/\D/g, "").slice(0, 1));
  const digits = raw.replace(/\D/g, "");
  const last = Math.max(values.length - 1, 0);
  const start = values.length ? Math.min(Math.max(startIndex, 0), last) : 0;
  if (!digits) {
    if (values.length) values[start] = "";
    return { values, focusIndex: start };
  }
  if (digits.length === 1) {
    if (values.length) values[start] = digits;
    return { values, focusIndex: Math.min(start + 1, last) };
  }
  digits.split("").forEach((digit, offset) => {
    const index = start + offset;
    if (index < values.length) values[index] = digit;
  });
  const placed = Math.min(digits.length, Math.max(values.length - start, 0));
  return { values, focusIndex: Math.min(start + placed, last) };
}

export function staffRoleFromRows(rows: readonly { role?: unknown }[]): "owner" | "admin" | "none" {
  let admin = false;
  for (const row of rows) {
    if (row.role === "owner") return "owner";
    if (row.role === "admin") admin = true;
  }
  return admin ? "admin" : "none";
}
