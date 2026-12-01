import type { Locale } from "@/i18n/routing";
import { adminCopy, countryLabel, formatCount } from "./copy";
import { addDays, eachDay, inclusiveDays, type DateRange } from "./dates";

export type DailyRow = {
  day: string;
  dimension: string;
  value: string;
  pageviews: number;
  visitors: number;
};

export type FunnelRow = {
  day: string;
  funnel: string;
  step: string;
  visitors: number;
};

export type BarItem = {
  key: string;
  label: string;
  text: string;
  width: number;
};

export type FunnelStepView = {
  id: string;
  label: string;
  text: string;
  width: number;
  last: boolean;
};

export type VisitorModel = {
  empty: boolean;
  days: number;
  todayText: string;
  todayDelta: { text: string; direction: "up" | "down" } | null;
  viewsText: string;
  visitorsText: string;
  line: { line: string; area: string } | null;
  pages: BarItem[];
  countries: BarItem[];
  referrers: BarItem[];
  utm: BarItem[];
  devices: BarItem[];
  searches: BarItem[];
  listing: FunnelStepView[];
  waitlist: FunnelStepView[];
};

const LISTING_STEPS = ["listing_view", "listing_create_start", "listing_published"] as const;
const WAITLIST_STEPS = ["waitlist_view", "waitlist_submit", "waitlist_confirmed"] as const;
const DEVICES = ["mobile", "tablet", "desktop", "unknown"] as const;

export function sumErrors(rows: { count: number }[]) {
  return rows.reduce((sum, row) => sum + (Number.isFinite(row.count) && row.count > 0 ? row.count : 0), 0);
}

export function linePaths(values: number[]): { line: string; area: string } | null {
  if (values.length === 0 || values.every((value) => value <= 0)) return null;
  const left = 8;
  const right = 632;
  const top = 8;
  const bottom = 152;
  const max = Math.max(...values);
  const step = values.length === 1 ? 0 : (right - left) / (values.length - 1);
  const points = values.map((value, index) => {
    const x = Math.round((left + step * index) * 10) / 10;
    const y = Math.round((bottom - (value / max) * (bottom - top)) * 10) / 10;
    return [x, y] as const;
  });
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point[0]},${point[1]}`).join(" ");
  const last = points[points.length - 1]!;
  const first = points[0]!;
  return { line, area: `${line} L${last[0]},${bottom} L${first[0]},${bottom} Z` };
}

export function buildVisitorModel(input: {
  rows: DailyRow[];
  funnels: FunnelRow[];
  range: DateRange;
  today: string;
  locale: Locale;
}): VisitorModel {
  const copy = adminCopy(input.locale);
  const inRange = (day: string) => day >= input.range.from && day <= input.range.to;
  const ranged = input.rows.filter((row) => inRange(row.day));
  const days = eachDay(input.range.from, input.range.to);
  const totals = ranged.filter((row) => row.dimension === "total");
  const viewsByDay = new Map<string, number>();
  for (const row of totals) viewsByDay.set(row.day, (viewsByDay.get(row.day) ?? 0) + row.pageviews);
  const series = days.map((day) => viewsByDay.get(day) ?? 0);
  const viewSum = series.reduce((sum, value) => sum + value, 0);
  const visitorSum = totals.reduce((sum, row) => sum + row.visitors, 0);
  const todayRow = input.rows.find((row) => row.day === input.today && row.dimension === "total");
  const previous = input.rows.find((row) => row.day === addDays(input.today, -7) && row.dimension === "total");
  const listing = funnelSteps(
    input.funnels.filter((row) => row.funnel === "listing" && inRange(row.day)),
    LISTING_STEPS,
    copy.steps,
    input.locale,
  );
  const waitlist = funnelSteps(
    input.funnels.filter((row) => row.funnel === "waitlist" && inRange(row.day)),
    WAITLIST_STEPS,
    copy.steps,
    input.locale,
  );
  const pages = bars(ranged, "path", (value) => value, input.locale);
  const countries = bars(ranged, "country", (value) => countryLabel(value, input.locale), input.locale);
  const referrers = bars(ranged, "referrer_host", (value) => value, input.locale);
  const utm = bars(ranged, "utm_source", (value) => value, input.locale);
  const devices = bars(ranged, "device", (value) => deviceLabel(value, copy.device), input.locale);
  const searches = bars(ranged, "search_term", (value) => value, input.locale);
  const funnelActive = [...listing, ...waitlist].some((step) => step.text !== "0");
  const grouped = pages.length + countries.length + referrers.length + utm.length + devices.length + searches.length > 0;
  const empty = viewSum === 0 && visitorSum === 0 && !funnelActive && !grouped;

  return {
    empty,
    days: inclusiveDays(input.range.from, input.range.to),
    todayText: formatCount(todayRow?.visitors ?? 0, input.locale),
    todayDelta: delta(todayRow?.visitors ?? 0, previous?.visitors ?? 0, copy),
    viewsText: formatCount(viewSum, input.locale),
    visitorsText: formatCount(visitorSum, input.locale),
    line: linePaths(series),
    pages,
    countries,
    referrers,
    utm,
    devices,
    searches,
    listing: listing.some((step) => step.text !== "0") ? listing : [],
    waitlist: waitlist.some((step) => step.text !== "0") ? waitlist : [],
  };
}

function deviceLabel(value: string, labels: { mobile: string; tablet: string; desktop: string; unknown: string }) {
  if ((DEVICES as readonly string[]).includes(value)) return labels[value as (typeof DEVICES)[number]];
  return value;
}

function delta(
  today: number,
  previous: number,
  copy: { deltaUp: (percent: number) => string; deltaDown: (percent: number) => string },
) {
  if (today < 5 || previous < 5) return null;
  const percent = Math.round(((today - previous) / previous) * 100);
  if (percent === 0) return null;
  if (percent > 0) return { text: copy.deltaUp(percent), direction: "up" as const };
  return { text: copy.deltaDown(percent), direction: "down" as const };
}

function bars(rows: DailyRow[], dimension: string, label: (value: string) => string, locale: Locale): BarItem[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.dimension !== dimension || !row.value) continue;
    counts.set(row.value, (counts.get(row.value) ?? 0) + row.pageviews);
  }
  const items = [...counts.entries()]
    .filter(([, count]) => count > 0)
    .map(([value, count]) => ({ value, count, label: label(value) }));
  const open = items.filter((item) => item.count >= 5).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, locale));
  const hidden = items
    .filter((item) => item.count < 5)
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const top = [...open, ...hidden].slice(0, 8);
  const max = open[0]?.count ?? 0;
  return top.map((item) => ({
    key: item.value,
    label: item.label,
    text: formatCount(item.count, locale),
    width: item.count < 5 || max <= 0 ? 12 : Math.max(8, Math.round((item.count / max) * 100)),
  }));
}

function funnelSteps(
  rows: FunnelRow[],
  steps: readonly string[],
  labels: Record<string, string>,
  locale: Locale,
): FunnelStepView[] {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.step, (counts.get(row.step) ?? 0) + row.visitors);
  const values = steps.map((step) => counts.get(step) ?? 0);
  const max = Math.max(...values, 0);
  return steps.map((step, index) => {
    const count = values[index] ?? 0;
    return {
      id: step,
      label: labels[step] ?? step,
      text: formatCount(count, locale),
      width: count <= 0 || max <= 0 ? 0 : count < 5 ? 12 : Math.max(8, Math.round((count / max) * 100)),
      last: index === steps.length - 1,
    };
  });
}
