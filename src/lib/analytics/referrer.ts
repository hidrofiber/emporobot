import { OWN_REFERRER_HOSTS } from "./constants";

const OWN = new Set<string>(OWN_REFERRER_HOSTS);

/** Nur der Hostname. Eigene Hosts und alles außer http(s) werden null. */
export function referrerHost(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  const value = referrer.trim();
  if (!value || value.length > 500) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host.length > 253 || OWN.has(host)) return null;
  return host;
}
