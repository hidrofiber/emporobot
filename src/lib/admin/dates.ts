const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function berlinToday(now = new Date()): string {
  return berlinDay(now);
}

export function berlinDay(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function isDay(value: string) {
  if (!DAY.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day;
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function inclusiveDays(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000) + 1;
}

export function eachDay(from: string, to: string) {
  const days: string[] = [];
  let cursor = from;
  while (cursor <= to && days.length < 800) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function formatStamp(iso: string, locale: "de" | "en") {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
    timeZone: "Europe/Berlin",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDay(iso: string, locale: "de" | "en") {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1)));
}

export type DateRange = { from: string; to: string };

export type RangePreset = "7" | "30" | "90" | "custom";

export function presetRange(preset: Exclude<RangePreset, "custom">, today: string): DateRange {
  const days = preset === "7" ? 7 : preset === "30" ? 30 : 90;
  return { from: addDays(today, -(days - 1)), to: today };
}

export type RangeError = "invalid" | "order" | "future" | "span";

/** Freier Zeitraum, höchstens 24 Monate, nicht in der Zukunft (Europe/Berlin). */
export function customRange(from: string, to: string, today: string): { range: DateRange } | { error: RangeError } {
  if (!isDay(from) || !isDay(to)) return { error: "invalid" };
  if (from > to) return { error: "order" };
  if (to > today) return { error: "future" };
  if (inclusiveDays(from, to) > 731) return { error: "span" };
  return { range: { from, to } };
}

/** Heute und der Vergleichstag liegen immer im Abfragefenster, auch bei einem älteren Zeitraum. */
export function queryWindow(range: DateRange, today: string): DateRange {
  const previous = addDays(today, -7);
  const from = range.from < previous ? range.from : previous;
  const to = range.to > today ? range.to : today;
  return { from, to };
}
