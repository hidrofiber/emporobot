import { statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { countryAt, decodeIpv4Table, encodeIpv4Table } from "./codec";
import { DBIP_COUNTRY_LITE_MONTH, DBIP_COUNTRY_LITE_RANGES } from "./dbip-country-data";
import { loadDefaultCountryTable } from "./dbip";
import { lookupCountry } from "./lookup";
import { countryFromTimeZone } from "./timezones";
import { ipv4ToInt } from "../ip";

function ipv4(ip: string): number {
  const value = ipv4ToInt(ip);
  if (value == null) throw new Error(ip);
  return value;
}

test("binary search hits ranges and leaves gaps empty", () => {
  const table = decodeIpv4Table(
    encodeIpv4Table([
      { start: ipv4("1.2.3.0"), end: ipv4("1.2.3.255"), code: "DE" },
      { start: ipv4("8.8.8.0"), end: ipv4("8.8.8.255"), code: "US" },
    ]),
  );
  expect(countryAt(table, ipv4("1.2.3.0"))).toBe("DE");
  expect(countryAt(table, ipv4("1.2.3.255"))).toBe("DE");
  expect(countryAt(table, ipv4("1.2.4.0"))).toBeNull();
  expect(countryAt(table, ipv4("8.8.8.8"))).toBe("US");
  expect(countryAt(table, ipv4("9.9.9.9"))).toBeNull();
});

test("timezone fallback maps Berlin, Vienna, and Zurich", () => {
  expect(countryFromTimeZone("Europe/Berlin")).toBe("DE");
  expect(countryFromTimeZone("Europe/Vienna")).toBe("AT");
  expect(countryFromTimeZone("Europe/Zurich")).toBe("CH");
  expect(countryFromTimeZone("Not/AZone")).toBeNull();
  expect(countryFromTimeZone(null)).toBeNull();
  expect(lookupCountry(null, "Europe/Berlin", null)).toBe("DE");
  expect(lookupCountry("10.0.0.1", "Europe/Zurich", null)).toBe("CH");
  expect(lookupCountry("2001:db8::1", "Europe/Vienna", null)).toBe("AT");
  expect(lookupCountry(null, "Etc/Unknown", null)).toBeNull();
});

test("the shipped DB-IP table stays compact and resolves known addresses", async () => {
  const file = statSync(new URL("./dbip-country-data.ts", import.meta.url));
  expect(file.size).toBeLessThan(1_200_000);
  expect(DBIP_COUNTRY_LITE_MONTH).toMatch(/^\d{4}-\d{2}$/);

  const table = await loadDefaultCountryTable();
  expect(table.starts.length).toBe(DBIP_COUNTRY_LITE_RANGES);
  expect(table.starts.length).toBeGreaterThan(100_000);
  expect(table.codes.length).toBeGreaterThan(200);
  for (let i = 0; i < table.starts.length; i++) {
    if (table.starts[i] > table.ends[i]) throw new Error("range inverted");
    if (i > 0 && table.starts[i] <= table.ends[i - 1]) throw new Error("ranges overlap");
    const code = table.codes[table.countries[i]];
    if (!code || !/^[A-Z]{2}$/.test(code)) throw new Error("country");
  }

  expect(lookupCountry("8.8.8.8", "Europe/Vienna", table)).toBe("US");
  expect(lookupCountry("88.198.1.1", null, table)).toBe("DE");
  expect(lookupCountry("10.1.2.3", "Europe/Zurich", table)).toBe("CH");
  expect(lookupCountry("203.0.113.10", "Europe/Berlin", table)).toBe("DE");
  expect(lookupCountry(null, "Europe/Vienna", table)).toBe("AT");
  expect(lookupCountry("2001:4860:4860::8888", "Europe/Berlin", table)).toBe("DE");
  for (const code of [lookupCountry("8.8.8.8", null, table), lookupCountry(null, "Europe/Berlin", table)]) {
    expect(code).toMatch(/^[A-Z]{2}$/);
  }
  expect(lookupCountry(null, "Not/AZone", table)).toBeNull();
});

test("DB-IP attribution is recorded for the CC BY 4.0 table", async () => {
  const notice = await readFile(new URL("../../../../NOTICE", import.meta.url), "utf8");
  const docs = await readFile(new URL("../../../../docs/admin-tracking.md", import.meta.url), "utf8");
  const data = await readFile(new URL("./dbip-country-data.ts", import.meta.url), "utf8");
  for (const text of [notice, docs, data]) {
    expect(text).toContain("IP Geolocation by DB-IP");
    expect(text).toContain("CC BY 4.0");
  }
  expect(notice).toContain("https://db-ip.com");
});
