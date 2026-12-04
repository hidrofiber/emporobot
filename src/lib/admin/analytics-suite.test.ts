import { expect, test } from "vitest";
import { toCsv } from "./csv";
import { addDays, formatAxisDay, presetRange, previousRange, queryWindow } from "./dates";
import type { DailyRow } from "./analytics";
import { buildAnalyticsSuite, moveIndex, periodDelta, rollupSeries } from "./analytics-suite";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";

const today = "2026-12-04";

test("axis ticks use a short day and the previous period follows Berlin", () => {
  expect(formatAxisDay("2026-11-05", "de")).toBe("5.11.");
  expect(formatAxisDay("2026-11-05", "en")).toBe("05/11");
  expect(presetRange("today", today)).toEqual({ from: today, to: today });
  expect(presetRange("yesterday", today)).toEqual({ from: "2026-12-03", to: "2026-12-03" });
  expect(presetRange("7", today)).toEqual({ from: "2026-11-28", to: today });
  expect(presetRange("month", today)).toEqual({ from: "2026-12-01", to: today });
  expect(previousRange(presetRange("today", today), "today")).toEqual({ from: "2026-12-03", to: "2026-12-03" });
  expect(previousRange(presetRange("7", today), "7")).toEqual({ from: "2026-11-21", to: "2026-11-27" });
  expect(previousRange(presetRange("month", today), "month")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  expect(queryWindow(presetRange("today", today), today, "today").from <= addDays(today, -13)).toBe(true);
});

test("deltas stay hidden under five and flat zero is neutral", () => {
  expect(periodDelta(4, 10, "de", (current, previous) => `${current} gegenüber ${previous}`)).toBeNull();
  expect(periodDelta(12, 10, "de", (current, previous) => `${current} gegenüber ${previous}`)).toEqual({
    text: "▲ +20,0 %",
    direction: "up",
    title: "12 gegenüber 10",
  });
  expect(periodDelta(8, 10, "en", (current, previous) => `${current} vs ${previous}`)?.text).toBe("▼ −20.0 %");
  expect(periodDelta(10, 10, "de", (current, previous) => `${current} gegenüber ${previous}`)?.direction).toBe("flat");
});

test("the suite sums daily uniques, censors small groups and keeps bounce empty", () => {
  const range = presetRange("7", today);
  const rows: DailyRow[] = [
    { day: today, dimension: "total", value: "all", pageviews: 20, visitors: 10 },
    { day: "2026-12-03", dimension: "total", value: "all", pageviews: 10, visitors: 8 },
    { day: "2026-11-27", dimension: "total", value: "all", pageviews: 10, visitors: 6 },
    { day: today, dimension: "path", value: "/de/angebot/kuka/", pageviews: 9, visitors: 7 },
    { day: today, dimension: "path", value: "/de/kategorie/industrial/", pageviews: 6, visitors: 5 },
    { day: today, dimension: "path", value: "/de/suche/", pageviews: 3, visitors: 2 },
    { day: today, dimension: "referrer_host", value: "(direct)", pageviews: 12, visitors: 8 },
    { day: today, dimension: "utm_combo", value: "google\u001fcpc\u001fspring", pageviews: 8, visitors: 6 },
    { day: today, dimension: "country", value: "DE", pageviews: 11, visitors: 7 },
  ];
  const model = buildAnalyticsSuite({
    rows,
    funnels: [
      { day: today, funnel: "listing", step: "listing_view", visitors: 10 },
      { day: today, funnel: "listing", step: "listing_create_start", visitors: 6 },
      { day: today, funnel: "inquiry", step: "listing_view", visitors: 10 },
      { day: today, funnel: "inquiry", step: "inquiry_submit", visitors: 2 },
    ],
    events: [
      { day: today, event: "pageview", events: 20, visitors: 10, lastTs: "2026-12-04T10:00:00.000Z" },
      { day: "2026-11-27", event: "pageview", events: 10, visitors: 6, lastTs: "2026-11-27T10:00:00.000Z" },
    ],
    searches: [
      { day: today, term: "kuka", searches: 6, visitors: 5, resultSum: 12, measured: 6, zeroSearches: 0 },
      { day: today, term: "xyz", searches: 2, visitors: 2, resultSum: 0, measured: 2, zeroSearches: 2 },
    ],
    paths: [
      { day: today, event: "listing_view", path: "/de/angebot/kuka/", events: 9, visitors: 7 },
      { day: today, event: "inquiry_submit", path: "/de/angebot/kuka/", events: 1, visitors: 1 },
    ],
    range,
    preset: "7",
    today,
    locale: "de",
    compare: true,
    inquiryAt: ["2026-12-04T08:00:00.000Z", "2026-12-04T09:00:00.000Z", "2026-12-03T09:00:00.000Z", "2026-12-02T09:00:00.000Z", "2026-12-01T09:00:00.000Z", "2026-11-20T09:00:00.000Z"],
    titles: { kuka: "KUKA KR AGILUS" },
    lastSeen: {},
  });

  expect(model.kpis.pageviews.value).toBe(30);
  expect(model.kpis.visitors.text).toBe("18");
  expect(model.kpis.perVisitor.text).toBe("1,7");
  expect(model.kpis.pageviews.delta?.direction).toBe("up");
  expect(model.pages.find((row) => row.key === "/de/suche/")?.pageviews).toBe(3);
  expect(model.categories[0]).toMatchObject({ key: "industrial", label: "Industrie" });
  expect(model.listings[0]).toMatchObject({ title: "KUKA KR AGILUS", views: 9, enquiries: 1 });
  expect(model.zeroSearches.map((row) => row.term)).toEqual(["xyz"]);
  expect(model.events.find((row) => row.name === "pageview")?.volume).toBe(20);
  expect(model.events.find((row) => row.name === "dsa_report_submit")?.status).toBe("waiting");
  expect(model.events.find((row) => row.name === "inquiry_submit")?.status).toBe("active");
  const inquiry = model.funnels.find((funnel) => funnel.id === "inquiry");
  expect(inquiry?.steps[0]?.convTotal).toBe(100);
  expect(inquiry?.steps[1]?.convTotal).toBeNull();
  expect(model.kpis.inquiries.value).toBe(5);
  const weeks = rollupSeries(model.series, "week");
  expect(weeks.length).toBeGreaterThan(0);
  expect(weeks.reduce((sum, point) => sum + point.views, 0)).toBe(30);

  const hidden = buildAnalyticsSuite({
    rows: [{ day: today, dimension: "total", value: "all", pageviews: 3, visitors: 2 }],
    funnels: [],
    events: [],
    searches: [],
    paths: [],
    range: { from: today, to: today },
    preset: "today",
    today,
    locale: "de",
    compare: true,
    inquiryAt: [],
    titles: {},
    lastSeen: {},
  });
  expect(hidden.kpis.visitors.text).toBe("<5");
  expect(hidden.kpis.visitors.delta).toBeNull();
  expect(hidden.kpis.perVisitor.text).toBe("—");
});

test("keyboard movement and csv export stay inside the safe writer", () => {
  expect(moveIndex(0, 4, "ArrowRight")).toBe(1);
  expect(moveIndex(0, 4, "End")).toBe(3);
  expect(moveIndex(0, 4, "Home")).toBe(0);
  const csv = toCsv(["Begriff", "Suchen"], [["=cmd", "<5"], ["kuka", "6"]]);
  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(csv).toContain("'=cmd");
  expect(csv).not.toContain("\n=cmd");
});

test("German and English admin analytics catalogs match", () => {
  expect(Object.keys(de.adminAnalytics).sort()).toEqual(Object.keys(en.adminAnalytics).sort());
  expect(de.adminAnalytics.statusWaiting).toBe("Wartend");
  expect(en.adminAnalytics.statusWaiting).toBe("Waiting");
  expect(de.adminAnalytics.preset7).toBe("7T");
  expect(en.adminAnalytics.preset7).toBe("7D");
});
