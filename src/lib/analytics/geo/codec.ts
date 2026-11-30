/** Kompakte IPv4-Länder-Tabelle: Lücken als Varint, Spannen als Varint, Land als Index. */

export type Ipv4CountryTable = {
  starts: Uint32Array;
  ends: Uint32Array;
  countries: Uint8Array;
  codes: readonly string[];
};

export type Ipv4Range = {
  start: number;
  end: number;
  code: string;
};

const MAGIC = [0x45, 0x43, 0x31, 0x0a] as const;
const MAX_UINT32 = 0xffffffff;

export function encodeIpv4Table(ranges: readonly Ipv4Range[]): Uint8Array {
  const codes = [...new Set(ranges.map((range) => range.code))].sort();
  if (codes.length > 255) throw new Error("too_many_countries");
  for (const code of codes) {
    if (!/^[A-Z]{2}$/.test(code)) throw new Error("bad_country");
  }
  const index = new Map(codes.map((code, position) => [code, position]));
  const body: number[] = [];
  let previousEnd = -1;
  for (const range of ranges) {
    if (!Number.isInteger(range.start) || !Number.isInteger(range.end)) throw new Error("bad_range");
    if (range.start < 0 || range.end > MAX_UINT32 || range.end < range.start) throw new Error("bad_range");
    if (range.start <= previousEnd) throw new Error("overlap");
    pushVarint(body, range.start - (previousEnd + 1));
    pushVarint(body, range.end - range.start);
    body.push(index.get(range.code)!);
    previousEnd = range.end;
  }

  const header = 4 + 2 + codes.length * 2 + 4;
  const bytes = new Uint8Array(header + body.length);
  bytes.set(MAGIC, 0);
  const view = new DataView(bytes.buffer);
  view.setUint16(4, codes.length);
  let offset = 6;
  for (const code of codes) {
    bytes[offset] = code.charCodeAt(0);
    bytes[offset + 1] = code.charCodeAt(1);
    offset += 2;
  }
  view.setUint32(offset, ranges.length);
  offset += 4;
  bytes.set(body, offset);
  return bytes;
}

export function decodeIpv4Table(bytes: Uint8Array): Ipv4CountryTable {
  if (bytes.length < 10 || bytes[0] !== MAGIC[0] || bytes[1] !== MAGIC[1] || bytes[2] !== MAGIC[2] || bytes[3] !== MAGIC[3]) {
    throw new Error("bad_magic");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const countryCount = view.getUint16(4);
  let offset = 6;
  const codes: string[] = [];
  for (let i = 0; i < countryCount; i++) {
    if (offset + 2 > bytes.length) throw new Error("truncated");
    const code = String.fromCharCode(bytes[offset], bytes[offset + 1]);
    if (!/^[A-Z]{2}$/.test(code)) throw new Error("bad_country");
    codes.push(code);
    offset += 2;
  }
  if (offset + 4 > bytes.length) throw new Error("truncated");
  const rangeCount = view.getUint32(offset);
  offset += 4;
  const starts = new Uint32Array(rangeCount);
  const ends = new Uint32Array(rangeCount);
  const countries = new Uint8Array(rangeCount);
  const state = { i: offset };
  let previousEnd = -1;
  for (let i = 0; i < rangeCount; i++) {
    const gap = readVarint(bytes, state);
    const span = readVarint(bytes, state);
    if (state.i >= bytes.length) throw new Error("truncated");
    const country = bytes[state.i++];
    if (country >= codes.length) throw new Error("bad_country");
    const start = previousEnd + 1 + gap;
    const end = start + span;
    if (start > MAX_UINT32 || end > MAX_UINT32) throw new Error("bad_range");
    starts[i] = start;
    ends[i] = end;
    countries[i] = country;
    previousEnd = end;
  }
  if (state.i !== bytes.length) throw new Error("trailing");
  return { starts, ends, countries, codes };
}

/** Größter Bereich mit start <= ip. Lücken liefern null. */
export function countryAt(table: Ipv4CountryTable, ip: number): string | null {
  if (!Number.isInteger(ip) || ip < 0 || ip > MAX_UINT32) return null;
  let lo = 0;
  let hi = table.starts.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (table.starts[mid] <= ip) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (found < 0 || ip > table.ends[found]) return null;
  return table.codes[table.countries[found]] ?? null;
}

function pushVarint(body: number[], value: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("bad_varint");
  let remaining = value;
  while (remaining >= 0x80) {
    body.push((remaining & 0x7f) | 0x80);
    remaining = Math.floor(remaining / 128);
  }
  body.push(remaining);
}

function readVarint(bytes: Uint8Array, state: { i: number }): number {
  let result = 0;
  let factor = 1;
  for (let guard = 0; guard < 6; guard++) {
    if (state.i >= bytes.length) throw new Error("truncated");
    const byte = bytes[state.i++];
    result += (byte & 0x7f) * factor;
    if ((byte & 0x80) === 0) return result;
    factor *= 128;
  }
  throw new Error("bad_varint");
}
