import { DBIP_COUNTRY_LITE_GZ_BASE64 } from "./dbip-country-data";
import { decodeIpv4Table, type Ipv4CountryTable } from "./codec";
import { lookupCountry } from "./lookup";

let pending: Promise<Ipv4CountryTable> | null = null;

export function loadDefaultCountryTable(): Promise<Ipv4CountryTable> {
  pending ??= decodeGzippedBase64(DBIP_COUNTRY_LITE_GZ_BASE64);
  return pending;
}

/** Kaputte Tabelle fällt auf die Zeitzone zurück. Die IP bleibt im Speicher. */
export async function countryFromDefaultTable(ip: string | null, timeZone: string | null): Promise<string | null> {
  try {
    return lookupCountry(ip, timeZone, await loadDefaultCountryTable());
  } catch {
    return lookupCountry(ip, timeZone, null);
  }
}

export async function decodeGzippedBase64(base64: string): Promise<Ipv4CountryTable> {
  const compressed = base64ToBytes(base64);
  const raw = await gunzip(compressed);
  return decodeIpv4Table(raw);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
