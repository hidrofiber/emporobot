import { isPublicIpv4, ipv4ToInt, normalizeIp } from "../ip";
import { countryAt, type Ipv4CountryTable } from "./codec";
import { countryFromTimeZone } from "./timezones";

export type { Ipv4CountryTable };

/**
 * Öffentliche IPv4 gegen die Tabelle, sonst die Zeitzone.
 * Das Ergebnis ist ISO-2 oder null. Die IP wird nicht zurückgegeben.
 */
export function lookupCountry(
  ip: string | null,
  timeZone: string | null,
  table: Ipv4CountryTable | null,
): string | null {
  const normalized = normalizeIp(ip);
  if (normalized && isPublicIpv4(normalized) && table) {
    const value = ipv4ToInt(normalized);
    if (value != null) {
      const code = countryAt(table, value);
      if (code && /^[A-Z]{2}$/.test(code)) return code;
    }
  }
  return countryFromTimeZone(timeZone);
}
