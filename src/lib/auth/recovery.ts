export const RECOVERY_READY_KEY = "emporobot-recovery-ready";
export const PASSWORD_SAVED_KEY = "emporobot-password-saved";

const RECOVERY_PARAMS = [
  "code",
  "token_hash",
  "type",
  "access_token",
  "refresh_token",
  "token_type",
  "expires_in",
  "expires_at",
  "error",
  "error_code",
  "error_description",
] as const;

export type RecoveryLink =
  | { kind: "code"; code: string }
  | { kind: "hash"; accessToken: string; refreshToken: string }
  | { kind: "none" };

function hashParams(hash: string) {
  const value = hash.startsWith("#") ? hash.slice(1) : hash;
  return new URLSearchParams(value);
}

/** PKCE-Code oder Hash-Recovery lesen, bevor die Adresse bereinigt wird. */
export function readRecoveryLink(href: string): RecoveryLink {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { kind: "none" };
  }
  const code = url.searchParams.get("code")?.trim() ?? "";
  if (code) return { kind: "code", code };
  const hash = hashParams(url.hash);
  const accessToken = hash.get("access_token")?.trim() ?? "";
  if (hash.get("type") === "recovery" && accessToken) {
    return {
      kind: "hash",
      accessToken,
      refreshToken: hash.get("refresh_token")?.trim() ?? "",
    };
  }
  return { kind: "none" };
}

/** Query oder Hash enthält Auth-Parameter, auch wenn der Link unvollständig ist. */
export function hasRecoveryLinkArtifacts(href: string): boolean {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  const hash = hashParams(url.hash);
  return RECOVERY_PARAMS.some((key) => url.searchParams.has(key) || hash.has(key));
}

/** Auth-Parameter aus Query und Hash entfernen. Andere Parameter und Anker bleiben. */
export function recoveryCleanHref(href: string): string {
  const url = new URL(href);
  for (const key of RECOVERY_PARAMS) url.searchParams.delete(key);
  const hash = hashParams(url.hash);
  let fragment = url.hash;
  if (RECOVERY_PARAMS.some((key) => hash.has(key))) {
    for (const key of RECOVERY_PARAMS) hash.delete(key);
    const rest = hash.toString();
    fragment = rest ? `#${rest}` : "";
  }
  const search = url.searchParams.toString();
  return `${url.pathname}${search ? `?${search}` : ""}${fragment}`;
}
