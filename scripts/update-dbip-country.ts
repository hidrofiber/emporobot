/**
 * Lädt DB-IP Country Lite (CC BY 4.0) und die IANA-Zeitzonen und schreibt
 * die kompakte IPv4-Tabelle plus die Zeitzonen-Karte.
 * Nicht in CI. Kein Live-Supabase.
 *
 *   node --experimental-strip-types scripts/update-dbip-country.ts
 *   node --experimental-strip-types scripts/update-dbip-country.ts --month 2026-11
 */
import { gunzipSync, gzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { countryAt, decodeIpv4Table, encodeIpv4Table, type Ipv4Range } from "../src/lib/analytics/geo/codec.ts";

const root = path.resolve(import.meta.dirname, "..");
const now = new Date();
const requested = process.argv.find((arg) => /^\d{4}-\d{2}$/.test(arg)) ?? currentMonth(now);

const downloaded = await downloadFirst([
  `https://download.db-ip.com/free/dbip-country-lite-${requested}.csv.gz`,
  `https://download.db-ip.com/free/dbip-country-lite-${shiftMonth(requested, -1)}.csv.gz`,
]);
const monthArg = downloaded.month;
const csvGz = downloaded.bytes;
const zoneTab = await fetchText("https://data.iana.org/time-zones/data/zone1970.tab");
const backward = await fetchText("https://data.iana.org/time-zones/data/backward");

const ranges = mergeRanges(parseCsv(gunzipSync(csvGz)));
const encoded = encodeIpv4Table(ranges);
const packed = gzipSync(encoded, { level: 9 });
const decoded = decodeIpv4Table(gunzipSync(packed));
assertLookup(decoded, "8.8.8.8", "US");
assertLookup(decoded, "88.198.1.1", "DE");

const base64 = Buffer.from(packed).toString("base64");
const lines = base64.match(/.{1,120}/g) ?? [];
const dataPath = path.join(root, "src/lib/analytics/geo/dbip-country-data.ts");
writeFileSync(
  dataPath,
  `/** IP Geolocation by DB-IP (https://db-ip.com), CC BY 4.0. Monat ${monthArg}. Erzeugt von scripts/update-dbip-country.ts. Nicht von Hand ändern. */\n` +
    `export const DBIP_COUNTRY_LITE_MONTH = ${JSON.stringify(monthArg)};\n` +
    `export const DBIP_COUNTRY_LITE_RANGES = ${ranges.length};\n` +
    `export const DBIP_COUNTRY_LITE_GZ_BASE64 = [\n${lines.map((line) => `  ${JSON.stringify(line)},`).join("\n")}\n].join("");\n`,
);

const zones = timezoneMap(zoneTab, backward);
const zonePath = path.join(root, "src/lib/analytics/geo/timezones.ts");
const entries = Object.entries(zones)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([zone, code]) => `  ${JSON.stringify(zone)}: ${JSON.stringify(code)},`)
  .join("\n");
writeFileSync(
  zonePath,
  `/** IANA zone1970.tab (Public Domain) plus backward-Aliase. Erstes Land ist das bevölkerungsreichste. Erzeugt von scripts/update-dbip-country.ts. */\n` +
    `export const TIMEZONE_COUNTRY: Readonly<Record<string, string>> = {\n${entries}\n};\n\n` +
    `export function countryFromTimeZone(timeZone: string | null | undefined): string | null {\n` +
    `  if (!timeZone) return null;\n` +
    `  const code = TIMEZONE_COUNTRY[timeZone.trim()];\n` +
    `  return code && /^[A-Z]{2}$/.test(code) ? code : null;\n` +
    `}\n`,
);

if (zones["Europe/Berlin"] !== "DE" || zones["Europe/Vienna"] !== "AT" || zones["Europe/Zurich"] !== "CH") {
  throw new Error("timezone map missed Berlin, Vienna, or Zurich");
}

console.log(
  `month ${monthArg} ranges ${ranges.length} countries ${new Set(ranges.map((range) => range.code)).size} gzip ${packed.length} base64-file ${base64.length} zones ${Object.keys(zones).length}`,
);

function currentMonth(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function downloadFirst(urls: string[]): Promise<{ month: string; bytes: Buffer }> {
  let last = "download failed";
  for (const url of urls) {
    const response = await fetch(url, { headers: { "user-agent": "emporobot-geo-update" } });
    if (response.ok) {
      const month = /(\d{4}-\d{2})\.csv\.gz$/.exec(url)?.[1];
      if (!month) throw new Error("month missing in download url");
      return { month, bytes: Buffer.from(await response.arrayBuffer()) };
    }
    last = `${url} ${response.status}`;
  }
  throw new Error(last);
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { headers: { "user-agent": "emporobot-geo-update" } });
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.text();
}

function parseCsv(csv: Buffer): Ipv4Range[] {
  const ranges: Ipv4Range[] = [];
  for (const line of csv.toString("utf8").split("\n")) {
    const match = /^([^,\s]+),([^,\s]+),([A-Z]{2})\s*$/.exec(line);
    if (!match || match[3] === "ZZ" || match[1].includes(":")) continue;
    const start = ipv4(match[1]);
    const end = ipv4(match[2]);
    if (start == null || end == null || end < start) continue;
    ranges.push({ start, end, code: match[3] });
  }
  ranges.sort((a, b) => a.start - b.start);
  return ranges;
}

function mergeRanges(ranges: Ipv4Range[]): Ipv4Range[] {
  const merged: Ipv4Range[] = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && last.code === range.code && last.end + 1 === range.start) {
      last.end = range.end;
    } else if (last && range.start <= last.end) {
      throw new Error("overlapping source ranges");
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

function ipv4(ip: string): number | null {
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

function assertLookup(table: ReturnType<typeof decodeIpv4Table>, ip: string, code: string) {
  const value = ipv4(ip);
  if (value == null || countryAt(table, value) !== code) {
    throw new Error(`${ip} expected ${code}`);
  }
}

function timezoneMap(zoneTab: string, backwardText: string): Record<string, string> {
  const zones: Record<string, string> = {};
  for (const line of zoneTab.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const [countries, , name] = line.split("\t");
    const code = countries?.split(",")[0];
    if (name && code && /^[A-Z]{2}$/.test(code)) zones[name] = code;
  }
  const links = new Map<string, string>();
  for (const line of backwardText.split("\n")) {
    const match = /^Link\s+(\S+)\s+(\S+)/.exec(line.split("#")[0]?.trim() ?? "");
    if (match) links.set(match[2], match[1]);
  }
  const resolve = (name: string, guard = 0): string => {
    const next = links.get(name);
    if (!next || guard > 8) return name;
    return resolve(next, guard + 1);
  };
  for (const [alias, target] of links) {
    const canonical = resolve(target);
    const code = zones[canonical];
    if (code && !zones[alias]) zones[alias] = code;
  }
  return zones;
}
