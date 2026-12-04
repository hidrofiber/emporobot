import type { Locale } from "@/i18n/routing";
import type { DailyRow, FunnelRow } from "./analytics";
import { adminCopy, countryLabel, formatCount, formatExact } from "./copy";
import { addDays, berlinDay, eachDay, formatDay, previousRange, type DateRange, type RangePreset } from "./dates";

export const ACTIVE_EVENTS = [
  "pageview",
  "search",
  "waitlist_view",
  "waitlist_submit",
  "waitlist_confirmed",
  "listing_view",
  "listing_create_start",
  "listing_published",
  "inquiry_submit",
  "zero_result_search",
] as const;

export const WAITING_EVENTS = ["dsa_report_submit"] as const;

const FUNNELS = {
  waitlist: ["waitlist_view", "waitlist_submit", "waitlist_confirmed"],
  listing: ["listing_view", "listing_create_start", "listing_published"],
  inquiry: ["listing_view", "inquiry_submit"],
} as const;

export type EventDailyRow = {
  day: string;
  event: string;
  events: number;
  visitors: number;
  lastTs: string | null;
};

export type SearchDailyRow = {
  day: string;
  term: string;
  searches: number;
  visitors: number;
  resultSum: number;
  measured: number;
  zeroSearches: number;
};

export type PathEventRow = {
  day: string;
  event: string;
  path: string;
  events: number;
  visitors: number;
};

export type LiveSnapshot = {
  active5: number;
  active15: number;
  asOf: string;
  lastSeen: Record<string, string>;
};

export type Delta = {
  text: string;
  direction: "up" | "down" | "flat";
  title: string;
};

export type CountMetric = {
  value: number;
  text: string;
  delta: Delta | null;
};

export type SeriesPoint = {
  key: string;
  label: string;
  views: number;
  visitors: number;
  prevViews: number;
  prevVisitors: number;
};

export type MeasureRow = {
  key: string;
  label: string;
  visitors: number;
  pageviews: number;
  prevVisitors: number;
  prevPageviews: number;
};

export type ComboRow = MeasureRow & {
  source: string;
  medium: string;
  campaign: string;
};

export type ListingRow = {
  path: string;
  title: string;
  views: number;
  enquiries: number;
  prevViews: number;
};

export type SearchRow = {
  term: string;
  searches: number;
  measured: number;
  resultSum: number;
};

export type EventRow = {
  name: string;
  status: "active" | "waiting";
  volume: number | null;
  previous: number | null;
  spark: number[];
  lastSeen: string | null;
};

export type FunnelRateStep = {
  id: string;
  label: string;
  count: number;
  width: number;
  last: boolean;
  convTotal: number | null;
  convStep: number | null;
  drop: number | null;
};

export type FunnelView = {
  id: "waitlist" | "listing" | "inquiry";
  steps: FunnelRateStep[];
};

export type SuiteModel = {
  empty: boolean;
  range: DateRange;
  previous: DateRange;
  kpis: {
    pageviews: CountMetric;
    visitors: CountMetric;
    perVisitor: { text: string; delta: Delta | null };
    inquiries: CountMetric;
  };
  series: SeriesPoint[];
  pages: MeasureRow[];
  countries: MeasureRow[];
  referrers: MeasureRow[];
  utmSource: MeasureRow[];
  utmMedium: MeasureRow[];
  utmCampaign: MeasureRow[];
  utmCombo: ComboRow[];
  locales: MeasureRow[];
  devices: MeasureRow[];
  listings: ListingRow[];
  categories: MeasureRow[];
  enquiryPages: MeasureRow[];
  searches: SearchRow[];
  zeroSearches: SearchRow[];
  events: EventRow[];
  funnels: FunnelView[];
  mini: { visitors: number; text: string; series: number[]; delta: Delta | null };
};

export function periodDelta(
  current: number,
  previous: number,
  locale: Locale,
  against: (current: string, previous: string) => string,
): Delta | null {
  if (current < 5 || previous < 5) return null;
  return percentDelta(current, previous, locale, against, (value) => formatExact(value, locale));
}

export function moveIndex(current: number, length: number, key: string): number | null {
  if (length <= 0) return null;
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % length;
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + length) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
}

export function rollupSeries(points: SeriesPoint[], grain: "day" | "week"): SeriesPoint[] {
  if (grain === "day") return points;
  const groups = new Map<string, SeriesPoint>();
  const order: string[] = [];
  for (const point of points) {
    const key = isoWeek(point.key);
    const existing = groups.get(key);
    if (!existing) {
      order.push(key);
      groups.set(key, { key, label: key, views: point.views, visitors: point.visitors, prevViews: point.prevViews, prevVisitors: point.prevVisitors });
      continue;
    }
    existing.views += point.views;
    existing.visitors += point.visitors;
    existing.prevViews += point.prevViews;
    existing.prevVisitors += point.prevVisitors;
  }
  return order.map((key) => groups.get(key)!);
}

export function shareText(part: number, whole: number, locale: Locale): string {
  if (part < 5 || whole <= 0) return "—";
  return percentNumber((part / whole) * 100, locale);
}

export function averageText(sum: number, measured: number, locale: Locale): string {
  if (measured <= 0) return "—";
  return (sum / measured).toLocaleString(locale === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function percentNumber(value: number, locale: Locale): string {
  const rounded = Math.round(value * 10) / 10;
  return rounded.toLocaleString(locale === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function buildAnalyticsSuite(input: {
  rows: DailyRow[];
  funnels: FunnelRow[];
  events: EventDailyRow[];
  searches: SearchDailyRow[];
  paths: PathEventRow[];
  range: DateRange;
  preset: RangePreset;
  today: string;
  locale: Locale;
  compare: boolean;
  inquiryAt: string[];
  titles: Record<string, string>;
  lastSeen: Record<string, string>;
}): SuiteModel {
  const copy = adminCopy(input.locale);
  const previous = previousRange(input.range, input.preset);
  const compare = input.compare;
  const totals = totalOf(input.rows, input.range);
  const prevTotals = totalOf(input.rows, previous);
  const against = copy.deltaAgainst;
  const pageviews: CountMetric = {
    value: totals.pageviews,
    text: formatCount(totals.pageviews, input.locale),
    delta: compare ? periodDelta(totals.pageviews, prevTotals.pageviews, input.locale, against) : null,
  };
  const visitors: CountMetric = {
    value: totals.visitors,
    text: formatCount(totals.visitors, input.locale),
    delta: compare ? periodDelta(totals.visitors, prevTotals.visitors, input.locale, against) : null,
  };
  const perVisitor = perVisitorMetric(totals, prevTotals, input.locale, compare, against);
  const inquiriesNow = countInquiries(input.inquiryAt, input.range);
  const inquiriesPrev = countInquiries(input.inquiryAt, previous);
  const inquiries: CountMetric = {
    value: inquiriesNow,
    text: formatCount(inquiriesNow, input.locale),
    delta: compare ? periodDelta(inquiriesNow, inquiriesPrev, input.locale, against) : null,
  };

  const viewMap = byDay(input.rows, "pageviews");
  const visitorMap = byDay(input.rows, "visitors");
  const days = eachDay(input.range.from, input.range.to);
  const prevDays = eachDay(previous.from, previous.to);
  const series = days.map((day, index) => {
    const prevDay = prevDays[index] ?? "";
    return {
      key: day,
      label: formatDay(day, input.locale),
      views: viewMap.get(day) ?? 0,
      visitors: visitorMap.get(day) ?? 0,
      prevViews: prevDay ? viewMap.get(prevDay) ?? 0 : 0,
      prevVisitors: prevDay ? visitorMap.get(prevDay) ?? 0 : 0,
    };
  });

  const pages = measures(input.rows, "path", input.range, previous, (value) => value);
  const countries = measures(input.rows, "country", input.range, previous, (value) => countryLabel(value, input.locale));
  const referrers = measures(input.rows, "referrer_host", input.range, previous, (value) =>
    value === "(direct)" ? copy.direct : value,
  );
  const utmSource = measures(input.rows, "utm_source", input.range, previous, (value) => value);
  const utmMedium = measures(input.rows, "utm_medium", input.range, previous, (value) => value);
  const utmCampaign = measures(input.rows, "utm_campaign", input.range, previous, (value) => value);
  const utmCombo = comboRows(input.rows, input.range, previous, copy.notSet);
  const locales = measures(input.rows, "locale", input.range, previous, (value) => value);
  const devices = measures(input.rows, "device", input.range, previous, (value) => deviceName(value, copy.device));
  const categories = categoryRows(pages, copy.categoryNames);
  const listings = listingRows(input.rows, input.paths, input.range, previous, input.titles);
  const enquiryPages = enquiryRows(input.paths, input.range, previous);
  const searchRows = searchRowsOf(input.searches, input.range);
  const zeroSearches = searchRows.filter((row) => row.measured > 0 && row.resultSum === 0);
  const events = eventRows(input.events, input.range, previous, input.lastSeen);
  const funnels = (Object.keys(FUNNELS) as (keyof typeof FUNNELS)[]).map((id) =>
    funnelView(input.funnels, id, input.range, copy.steps),
  );
  const miniDays = eachDay(addDays(input.today, -6), input.today);
  const miniPrev = eachDay(addDays(input.today, -13), addDays(input.today, -7));
  const miniVisitors = miniDays.reduce((sum, day) => sum + (visitorMap.get(day) ?? 0), 0);
  const miniPrevVisitors = miniPrev.reduce((sum, day) => sum + (visitorMap.get(day) ?? 0), 0);

  const grouped =
    pages.length + countries.length + referrers.length + searchRows.length + listings.length > 0 ||
    events.some((row) => (row.volume ?? 0) > 0) ||
    funnels.some((funnel) => funnel.steps.some((step) => step.count > 0));

  return {
    empty: totals.pageviews === 0 && totals.visitors === 0 && !grouped,
    range: input.range,
    previous,
    kpis: { pageviews, visitors, perVisitor, inquiries },
    series,
    pages,
    countries,
    referrers,
    utmSource,
    utmMedium,
    utmCampaign,
    utmCombo,
    locales,
    devices,
    listings,
    categories,
    enquiryPages,
    searches: searchRows,
    zeroSearches,
    events,
    funnels,
    mini: {
      visitors: miniVisitors,
      text: formatCount(miniVisitors, input.locale),
      series: miniDays.map((day) => visitorMap.get(day) ?? 0),
      delta: periodDelta(miniVisitors, miniPrevVisitors, input.locale, against),
    },
  };
}

function percentDelta(
  current: number,
  previous: number,
  locale: Locale,
  against: (current: string, previous: string) => string,
  render: (value: number) => string,
): Delta | null {
  if (previous === 0) return null;
  const rounded = Math.round(((current - previous) / previous) * 1000) / 10;
  const title = against(render(current), render(previous));
  if (rounded === 0) return { text: "0 %", direction: "flat", title };
  const number = Math.abs(rounded).toLocaleString(locale === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (rounded > 0) return { text: `▲ +${number} %`, direction: "up", title };
  return { text: `▼ −${number} %`, direction: "down", title };
}

function perVisitorMetric(
  current: { pageviews: number; visitors: number },
  previous: { pageviews: number; visitors: number },
  locale: Locale,
  compare: boolean,
  against: (current: string, previous: string) => string,
) {
  const text = current.visitors < 5 ? "—" : oneDecimal(current.pageviews / current.visitors, locale);
  if (!compare || current.visitors < 5 || previous.visitors < 5 || previous.pageviews <= 0) return { text, delta: null };
  const now = current.pageviews / current.visitors;
  const then = previous.pageviews / previous.visitors;
  return {
    text,
    delta: percentDelta(now, then, locale, against, (value) => oneDecimal(value, locale)),
  };
}

function oneDecimal(value: number, locale: Locale) {
  return value.toLocaleString(locale === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function totalOf(rows: DailyRow[], range: DateRange) {
  let pageviews = 0;
  let visitors = 0;
  for (const row of rows) {
    if (row.dimension !== "total" || row.value !== "all" || !inside(row.day, range)) continue;
    pageviews += row.pageviews;
    visitors += row.visitors;
  }
  return { pageviews, visitors };
}

function byDay(rows: DailyRow[], field: "pageviews" | "visitors") {
  const map = new Map<string, number>();
  for (const row of rows) {
    if (row.dimension !== "total" || row.value !== "all") continue;
    map.set(row.day, (map.get(row.day) ?? 0) + row[field]);
  }
  return map;
}

function inside(day: string, range: DateRange) {
  return day >= range.from && day <= range.to;
}

function measures(
  rows: DailyRow[],
  dimension: string,
  range: DateRange,
  previous: DateRange,
  label: (value: string) => string,
): MeasureRow[] {
  const current = new Map<string, { pageviews: number; visitors: number }>();
  const prior = new Map<string, { pageviews: number; visitors: number }>();
  for (const row of rows) {
    if (row.dimension !== dimension || !row.value) continue;
    const target = inside(row.day, range) ? current : inside(row.day, previous) ? prior : null;
    if (!target) continue;
    const item = target.get(row.value) ?? { pageviews: 0, visitors: 0 };
    item.pageviews += row.pageviews;
    item.visitors += row.visitors;
    target.set(row.value, item);
  }
  const keys = new Set([...current.keys(), ...prior.keys()]);
  return [...keys].map((key) => {
    const now = current.get(key) ?? { pageviews: 0, visitors: 0 };
    const then = prior.get(key) ?? { pageviews: 0, visitors: 0 };
    return {
      key,
      label: label(key),
      visitors: now.visitors,
      pageviews: now.pageviews,
      prevVisitors: then.visitors,
      prevPageviews: then.pageviews,
    };
  }).filter((row) => row.pageviews > 0 || row.visitors > 0 || row.prevPageviews > 0 || row.prevVisitors > 0);
}

function comboRows(rows: DailyRow[], range: DateRange, previous: DateRange, notSet: string): ComboRow[] {
  return measures(rows, "utm_combo", range, previous, (value) => value).map((row) => {
    const [source = "(none)", medium = "(none)", campaign = "(none)"] = row.key.split("\u001f");
    const show = (part: string) => (part === "(none)" ? notSet : part);
    return { ...row, source: show(source), medium: show(medium), campaign: show(campaign), label: [show(source), show(medium), show(campaign)].join(" · ") };
  });
}

function categoryRows(pages: MeasureRow[], names: object): MeasureRow[] {
  const map = new Map<string, MeasureRow>();
  for (const row of pages) {
    const id = categoryId(row.key);
    if (!id) continue;
    const label = textField(names, id) ?? id;
    const existing = map.get(id) ?? { key: id, label, visitors: 0, pageviews: 0, prevVisitors: 0, prevPageviews: 0 };
    existing.visitors += row.visitors;
    existing.pageviews += row.pageviews;
    existing.prevVisitors += row.prevVisitors;
    existing.prevPageviews += row.prevPageviews;
    map.set(id, existing);
  }
  return [...map.values()];
}

function categoryId(path: string) {
  const match = path.match(/^\/(?:de|en)\/kategorie\/([^/?#]+)\/?$/);
  if (!match?.[1]) return null;
  return decodeURIComponent(match[1]);
}

function listingRows(
  rows: DailyRow[],
  paths: PathEventRow[],
  range: DateRange,
  previous: DateRange,
  titles: Record<string, string>,
): ListingRow[] {
  const views = pathTotals(paths, "listing_view", range);
  const prev = pathTotals(paths, "listing_view", previous);
  const enquiries = pathTotals(paths, "inquiry_submit", range);
  const pageviews = measures(rows, "path", range, previous, (value) => value).filter((row) => listingPath(row.key));
  const keys = new Set([...views.keys(), ...prev.keys(), ...enquiries.keys(), ...pageviews.map((row) => row.key)]);
  const list: ListingRow[] = [];
  for (const path of keys) {
    if (!listingPath(path)) continue;
    const slug = listingSlug(path);
    const viewCount = views.get(path) ?? pageviews.find((row) => row.key === path)?.pageviews ?? 0;
    list.push({
      path,
      title: (slug && titles[slug]) || slug || path,
      views: viewCount,
      enquiries: enquiries.get(path) ?? 0,
      prevViews: prev.get(path) ?? 0,
    });
  }
  return list.filter((row) => row.views > 0 || row.enquiries > 0);
}

function enquiryRows(paths: PathEventRow[], range: DateRange, previous: DateRange): MeasureRow[] {
  const current = pathTotals(paths, "inquiry_submit", range);
  const prior = pathTotals(paths, "inquiry_submit", previous);
  return [...new Set([...current.keys(), ...prior.keys()])].map((path) => ({
    key: path,
    label: path,
    visitors: 0,
    pageviews: current.get(path) ?? 0,
    prevVisitors: 0,
    prevPageviews: prior.get(path) ?? 0,
  })).filter((row) => row.pageviews > 0 || row.prevPageviews > 0);
}

function pathTotals(paths: PathEventRow[], event: string, range: DateRange) {
  const map = new Map<string, number>();
  for (const row of paths) {
    if (row.event !== event || !inside(row.day, range)) continue;
    map.set(row.path, (map.get(row.path) ?? 0) + row.events);
  }
  return map;
}

function listingPath(path: string) {
  return /^\/(?:de|en)\/angebot\/[^/?#]+\/?$/.test(path);
}

function listingSlug(path: string) {
  const match = path.match(/^\/(?:de|en)\/angebot\/([^/?#]+)\/?$/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function searchRowsOf(rows: SearchDailyRow[], range: DateRange): SearchRow[] {
  const map = new Map<string, SearchRow>();
  for (const row of rows) {
    if (!inside(row.day, range) || !row.term) continue;
    const existing = map.get(row.term) ?? { term: row.term, searches: 0, measured: 0, resultSum: 0 };
    existing.searches += row.searches;
    existing.measured += row.measured;
    existing.resultSum += row.resultSum;
    map.set(row.term, existing);
  }
  return [...map.values()];
}

function eventRows(rows: EventDailyRow[], range: DateRange, previous: DateRange, lastSeen: Record<string, string>): EventRow[] {
  const sparkFrom = addDays(range.to, -6);
  const active = ACTIVE_EVENTS.map((name) => {
    const matched = rows.filter((row) => row.event === name);
    const volume = matched.filter((row) => inside(row.day, range)).reduce((sum, row) => sum + row.events, 0);
    const previousVolume = matched.filter((row) => inside(row.day, previous)).reduce((sum, row) => sum + row.events, 0);
    const spark = eachDay(sparkFrom, range.to).map((day) => matched.find((row) => row.day === day)?.events ?? 0);
    const stamps = matched.map((row) => row.lastTs).filter((value): value is string => Boolean(value));
    const latest = latestStamp(lastSeen[name], stamps);
    return { name, status: "active" as const, volume, previous: previousVolume, spark, lastSeen: latest };
  });
  const waiting = WAITING_EVENTS.map((name) => ({
    name,
    status: "waiting" as const,
    volume: null,
    previous: null,
    spark: [],
    lastSeen: null,
  }));
  return [...active, ...waiting];
}

function latestStamp(live: string | undefined, stamps: string[]) {
  const all = [...stamps, ...(live ? [live] : [])].filter((value) => !Number.isNaN(Date.parse(value)));
  if (all.length === 0) return null;
  return all.reduce((best, value) => (Date.parse(value) > Date.parse(best) ? value : best));
}

function funnelView(
  rows: FunnelRow[],
  id: keyof typeof FUNNELS,
  range: DateRange,
  labels: object,
): FunnelView {
  const steps = FUNNELS[id];
  const counts = steps.map((step) =>
    rows.filter((row) => row.funnel === id && row.step === step && inside(row.day, range)).reduce((sum, row) => sum + row.visitors, 0),
  );
  const max = Math.max(...counts, 0);
  const first = counts[0] ?? 0;
  return {
    id,
    steps: steps.map((step, index) => {
      const count = counts[index] ?? 0;
      const prev = index === 0 ? count : counts[index - 1] ?? 0;
      return {
        id: step,
        label: textField(labels, step) ?? step,
        count,
        width: count <= 0 || max <= 0 ? 0 : count < 5 ? 12 : Math.max(8, Math.round((count / max) * 100)),
        last: index === steps.length - 1,
        convTotal: index === 0 ? (count >= 5 ? 100 : null) : ratioPercent(count, first),
        convStep: index === 0 ? (count >= 5 ? 100 : null) : ratioPercent(count, prev),
        drop: index === 0 ? null : dropPercent(count, prev),
      };
    }),
  };
}

function ratioPercent(part: number, whole: number) {
  if (part < 5 || whole < 5) return null;
  return (part / whole) * 100;
}

function dropPercent(part: number, whole: number) {
  if (part < 5 || whole < 5) return null;
  return Math.max(0, (1 - part / whole) * 100);
}

function countInquiries(stamps: string[], range: DateRange) {
  let count = 0;
  for (const stamp of stamps) {
    const day = berlinDay(stamp);
    if (day && inside(day, range)) count += 1;
  }
  return count;
}

function textField(source: object, key: string) {
  if (!(key in source)) return null;
  const value = (source as Record<string, unknown>)[key];
  return typeof value === "string" ? value : null;
}

function deviceName(value: string, labels: { mobile: string; tablet: string; desktop: string; unknown: string }) {
  if (value === "mobile" || value === "tablet" || value === "desktop" || value === "unknown") return labels[value];
  return value;
}

function isoWeek(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1));
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const weekYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${weekYear}-W${String(week).padStart(2, "0")}`;
}
