/** IP nur im Speicher. Nichts davon wird gespeichert oder geloggt. */

const HEADER_ORDER = ["cf-connecting-ip", "x-real-ip", "x-forwarded-for"] as const;

export function clientIp(headers: Headers): string | null {
  for (const name of HEADER_ORDER) {
    const raw = headers.get(name);
    if (!raw) continue;
    const ip = normalizeIp(raw);
    if (ip) return ip;
  }
  return null;
}

/**
 * Adresse, die das Supabase-Edge-Gateway vor der Function setzt.
 * Der Stack ersetzt einen vom Aufrufer gesetzten `x-real-ip` oder verwirft ihn.
 * `cf-connecting-ip` und `x-forwarded-for` kann der Client selbst setzen; sie zählen hier nicht.
 */
export function platformClientIp(headers: Headers): string | null {
  return normalizeIp(headers.get("x-real-ip"));
}

export function userAgent(headers: Headers): string {
  return (headers.get("user-agent") ?? "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 300);
}

/** Erste Adresse, ohne Port. IPv4-mapped IPv6 wird zu IPv4. */
export function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let value = raw.split(",")[0]?.trim() ?? "";
  if (!value || value.toLowerCase() === "unknown") return null;
  const zone = value.indexOf("%");
  if (zone >= 0) value = value.slice(0, zone);
  if (value.startsWith("[")) {
    const end = value.indexOf("]");
    if (end > 1) value = value.slice(1, end);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(value)) {
    value = value.slice(0, value.lastIndexOf(":"));
  }
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(value);
  if (mapped) value = mapped[1];
  if (ipv4ToInt(value) != null) return value;
  if (value.includes(":") && /^[0-9a-f:]+$/i.test(value)) return value.toLowerCase();
  return null;
}

export function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value >>> 0;
}

/** Öffentliche IPv4. Privat, Loopback, Link-Local, CGNAT und Dokumentation fallen heraus. */
export function isPublicIpv4(ip: string): boolean {
  const value = ipv4ToInt(ip);
  if (value == null) return false;
  const a = value >>> 24;
  const b = (value >>> 16) & 255;
  const c = (value >>> 8) & 255;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a >= 224) return false;
  return true;
}
