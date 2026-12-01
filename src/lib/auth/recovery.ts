export const RECOVERY_READY_KEY = "emporobot-recovery-ready";
export const PASSWORD_SAVED_KEY = "emporobot-password-saved";

export type RecoveryLink =
  | { kind: "code"; code: string }
  | { kind: "hash"; accessToken: string; refreshToken: string }
  | { kind: "none" };

/** PKCE-Code oder Hash-Recovery lesen, bevor die Adresse bereinigt wird. */
export function readRecoveryLink(href: string): RecoveryLink {
  const url = new URL(href);
  const code = url.searchParams.get("code")?.trim() ?? "";
  if (code) return { kind: "code", code };
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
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

/** Code, Recovery-Typ und Hash entfernen. Der Pfad und übrige Parameter bleiben. */
export function recoveryCleanHref(href: string): string {
  const url = new URL(href);
  url.searchParams.delete("code");
  url.searchParams.delete("type");
  url.hash = "";
  const search = url.searchParams.toString();
  return `${url.pathname}${search ? `?${search}` : ""}`;
}
