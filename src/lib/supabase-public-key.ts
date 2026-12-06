/**
 * Allowlist für den öffentlichen Supabase-Schlüssel.
 * Nur ein anon-JWT oder ein sb_publishable_-Schlüssel. Alles andere bricht den Build ab,
 * bevor next die Variable in den Client einbettet.
 */
export function isAllowedPublicKey(key: string) {
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("sb_publishable_")) return true;
  return jwtRole(trimmed) === "anon";
}

export function assertIonosSupabaseEnv(url: string | undefined, anonKey: string | undefined) {
  const trimmedUrl = url?.trim() ?? "";
  const key = anonKey?.trim() ?? "";
  if (!trimmedUrl && !key) return;
  if (!trimmedUrl || !key) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL und NEXT_PUBLIC_SUPABASE_ANON_KEY müssen gemeinsam gesetzt sein. Der Build wird abgebrochen.",
    );
  }
  if (!isAllowedPublicKey(key)) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY ist kein anon-JWT (role anon) und beginnt nicht mit sb_publishable_. Der Build wird abgebrochen.",
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmedUrl);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL ist ungültig. Der Build wird abgebrochen.");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL muss https sein und ohne Zugangsdaten. Der Build wird abgebrochen.");
  }
}

function jwtRole(key: string) {
  const parts = key.trim().split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const payload = JSON.parse(decodeBase64(parts[1])) as { role?: unknown };
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

function decodeBase64(segment: string) {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.length % 4 === 0 ? normalized : normalized + "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(padded, "base64").toString("utf8");
}
