"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import type { Locale } from "@/i18n/routing";
import {
  averageText,
  moveIndex,
  percentNumber,
  rollupSeries,
  shareText,
  type ComboRow,
  type Delta,
  type EventRow,
  type FunnelView,
  type ListingRow,
  type LiveSnapshot,
  type MeasureRow,
  type SearchRow,
  type SeriesPoint,
  type SuiteModel,
} from "@/lib/admin/analytics-suite";
import { formatCount, formatExact, type AdminCopy } from "@/lib/admin/copy";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import { formatAxisDay, formatStamp, type RangeError, type RangePreset } from "@/lib/admin/dates";
import { Icon } from "./icons";

export type SuiteTab = "overview" | "acquisition" | "marketplace" | "events";
type Pill = "referrer" | "utm" | "country" | "locale" | "device";
type UtmMode = "combo" | "source" | "medium" | "campaign";
type SortKey = "label" | "visitors" | "pageviews" | "share" | "delta";
type Metric = "both" | "views" | "visitors";
type Grain = "day" | "week";

const TABS: SuiteTab[] = ["overview", "acquisition", "marketplace", "events"];
const PRESETS: RangePreset[] = ["today", "yesterday", "7", "30", "90", "month", "custom"];

export function VisitorsSuite({
  copy,
  locale,
  model,
  preset,
  draftFrom,
  draftTo,
  rangeError,
  live,
  refreshing,
  compare,
  onPreset,
  onDraftFrom,
  onDraftTo,
  onApplyRange,
  onCompare,
  onRefresh,
  initialTab = "overview",
}: {
  copy: AdminCopy;
  locale: Locale;
  model: SuiteModel | null;
  preset: RangePreset;
  draftFrom: string;
  draftTo: string;
  rangeError: RangeError | null;
  live: LiveSnapshot | null;
  refreshing: boolean;
  compare: boolean;
  onPreset: (preset: RangePreset) => void;
  onDraftFrom: (value: string) => void;
  onDraftTo: (value: string) => void;
  onApplyRange: () => void;
  onCompare: () => void;
  onRefresh: () => void;
  initialTab?: SuiteTab;
}) {
  const [tab, setTab] = useState<SuiteTab>(initialTab);
  const [pill, setPill] = useState<Pill>("referrer");
  const [utmMode, setUtmMode] = useState<UtmMode>("combo");
  const [metric, setMetric] = useState<Metric>("both");
  const [grain, setGrain] = useState<Grain>("day");
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const presetLabel: Record<RangePreset, string> = {
    today: copy.presetToday,
    yesterday: copy.presetYesterday,
    "7": copy.preset7,
    "30": copy.preset30,
    "90": copy.preset90,
    month: copy.presetMonth,
    custom: copy.presetCustom,
  };

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = moveIndex(index, TABS.length, event.key);
    if (next == null) return;
    event.preventDefault();
    const id = TABS[next]!;
    setTab(id);
    tabsRef.current[next]?.focus();
  }

  function exportCurrent() {
    if (!model) return;
    const table = tableFor(tab, model, copy, locale, compare, pill, utmMode);
    downloadCsv(`emporobot-analytics-${tab}-${model.range.from}-${model.range.to}.csv`, toCsv(table.headers, table.rows));
  }

  return (
    <>
      <div className="subtabs" role="tablist" aria-label={copy.suiteTabs}>
        {TABS.map((id, index) => (
          <button
            key={id}
            ref={(node) => {
              tabsRef.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`analytics-tab-${id}`}
            className={tab === id ? "is-on" : undefined}
            aria-selected={tab === id}
            aria-controls={`analytics-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            {id === "overview" ? copy.tabOverview : id === "acquisition" ? copy.tabAcquisition : id === "marketplace" ? copy.tabMarketplace : copy.tabEvents}
          </button>
        ))}
      </div>
      <div className="toolstrip">
        <LiveBlock copy={copy} locale={locale} live={live} />
        <div className="seg shape-ctrl" role="group" aria-label={copy.period}>
          {PRESETS.map((id) => (
            <button key={id} type="button" className={preset === id ? "is-on" : undefined} aria-pressed={preset === id} onClick={() => onPreset(id)}>
              {presetLabel[id]}
            </button>
          ))}
        </div>
        <button type="button" className="toggle" aria-pressed={compare} onClick={onCompare}>
          <span className="switch" aria-hidden="true" />
          {copy.compare}
        </button>
        <div className="push">
          <button type="button" className={refreshing ? "btn btn-ghost shape-ctrl btn-refresh is-busy" : "btn btn-ghost shape-ctrl btn-refresh"} aria-busy={refreshing} onClick={onRefresh} disabled={refreshing}>
            <span className="spin" aria-hidden="true" />
            {refreshing ? copy.refreshing : copy.refresh}
          </button>
          <button type="button" className="btn btn-primary shape-ctrl" onClick={exportCurrent} disabled={!model}>
            {copy.exportView}
          </button>
        </div>
      </div>
      {preset === "custom" ? (
        <form
          className="range-fields"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            onApplyRange();
          }}
        >
          <label>
            <span className="flabel">{copy.from}</span>
            <input className="input shape-ctrl" type="date" value={draftFrom} onChange={(event) => onDraftFrom(event.target.value)} required />
          </label>
          <label>
            <span className="flabel">{copy.to}</span>
            <input className="input shape-ctrl" type="date" value={draftTo} onChange={(event) => onDraftTo(event.target.value)} required />
          </label>
          <button className="btn btn-primary shape-ctrl" type="submit">{copy.apply}</button>
          {rangeError ? <p className="ferr" role="status">{rangeMessage(copy, rangeError)}</p> : null}
        </form>
      ) : null}
      <p className="visitor-lead">
        {copy.visitorLead}{" "}
        <span className="cookiefrei shape-pill">
          <Icon name="shield" /> {copy.cookiefrei}
        </span>
      </p>
      <div role="tabpanel" id={`analytics-panel-${tab}`} aria-labelledby={`analytics-tab-${tab}`}>
        {!model ? (
          <div className="empty shape-card">
            <h2>{copy.noVisitorData}</h2>
          </div>
        ) : tab === "overview" ? (
          <OverviewPanel copy={copy} locale={locale} model={model} compare={compare} metric={metric} grain={grain} preset={preset} onMetric={setMetric} onGrain={setGrain} onAcquisition={() => { setTab("acquisition"); setPill("referrer"); }} onCountries={() => { setTab("acquisition"); setPill("country"); }} />
        ) : tab === "acquisition" ? (
          <AcquisitionPanel copy={copy} locale={locale} model={model} compare={compare} pill={pill} utmMode={utmMode} onPill={setPill} onUtm={setUtmMode} />
        ) : tab === "marketplace" ? (
          <MarketplacePanel copy={copy} locale={locale} model={model} compare={compare} />
        ) : (
          <EventsPanel copy={copy} locale={locale} model={model} compare={compare} />
        )}
      </div>
    </>
  );
}

function LiveBlock({ copy, locale, live }: { copy: AdminCopy; locale: Locale; live: LiveSnapshot | null }) {
  const five = live ? formatCount(live.active5, locale) : "—";
  const fifteen = live ? formatCount(live.active15, locale) : "—";
  const stamp = live ? formatStamp(live.asOf, locale) : "—";
  return (
    <div className="live" role="status">
      <span className="live-dot" aria-hidden="true" />
      <div>
        <div>
          <span className="live-num">{five}</span> {copy.liveNow}
        </div>
        <div className="live-meta">
          {copy.live15(fifteen)} · {copy.liveAt(stamp)}
        </div>
      </div>
    </div>
  );
}

export function MiniLive({
  copy,
  locale,
  model,
  live,
  onOpen,
}: {
  copy: AdminCopy;
  locale: Locale;
  model: SuiteModel | null;
  live: LiveSnapshot | null;
  onOpen: () => void;
}) {
  const five = live ? formatCount(live.active5, locale) : "—";
  return (
    <section className="card shape-card mini-live">
      <div className="col live" role="status">
        <span className="live-dot" aria-hidden="true" />
        <div>
          <div className="k">{copy.liveNow}</div>
          <div className="v">{five}</div>
          <div className="live-meta">{copy.live15(live ? formatCount(live.active15, locale) : "—")}</div>
        </div>
      </div>
      <div className="col">
        <div className="k">{copy.overviewCardTitle}</div>
        <div className="v">{model?.mini.text ?? "—"}</div>
        {model?.mini.delta ? <DeltaView delta={model.mini.delta} /> : null}
        <p className="hint">{copy.visitorsHint}</p>
      </div>
      <Spark values={model?.mini.series ?? []} className="spark-lg" />
      <button type="button" className="card-link" onClick={onOpen}>{copy.overviewCardLink}</button>
    </section>
  );
}

function OverviewPanel({
  copy,
  locale,
  model,
  compare,
  metric,
  grain,
  preset,
  onMetric,
  onGrain,
  onAcquisition,
  onCountries,
}: {
  copy: AdminCopy;
  locale: Locale;
  model: SuiteModel;
  compare: boolean;
  metric: Metric;
  grain: Grain;
  preset: RangePreset;
  onMetric: (metric: Metric) => void;
  onGrain: (grain: Grain) => void;
  onAcquisition: () => void;
  onCountries: () => void;
}) {
  const showWeek = preset === "90" || model.series.length >= 60;
  const points = rollupSeries(model.series, showWeek && grain === "week" ? "week" : "day");
  const chartable = points.some((point) => point.views > 0 || point.visitors > 0);
  return (
    <>
      <section className="kpis kpis-6" aria-label={copy.tabOverview}>
        <Kpi k={copy.kpiPageviews} value={model.kpis.pageviews.text} delta={model.kpis.pageviews.delta} />
        <Kpi k={copy.kpiVisitors} value={model.kpis.visitors.text} delta={model.kpis.visitors.delta} hint={copy.visitorsHint} />
        <Kpi k={copy.kpiPerVisitor} value={model.kpis.perVisitor.text} delta={model.kpis.perVisitor.delta} />
        <Kpi k={copy.kpiBounce} value="—" hint={copy.kpiBounceHint} />
        <Kpi k={copy.kpiDuration} value="—" hint={copy.kpiDurationHint} />
        <Kpi k={copy.kpiInquiries} value={model.kpis.inquiries.text} delta={model.kpis.inquiries.delta} hint={copy.kpiInquiriesHint} />
      </section>
      {model.empty ? (
        <div className="empty shape-card">
          <h2>{copy.noVisitorData}</h2>
        </div>
      ) : (
        <>
          <section className="card shape-card chart-card" style={{ marginBottom: "var(--space-4)" }}>
            <div className="card-head">
              <h2>{copy.chartHeading}</h2>
              <div className="seg shape-ctrl" role="group" aria-label={copy.chartMetric}>
                <SegButton on={metric === "both"} label={copy.chartBoth} onClick={() => onMetric("both")} />
                <SegButton on={metric === "views"} label={copy.chartViews} onClick={() => onMetric("views")} />
                <SegButton on={metric === "visitors"} label={copy.chartVisitors} onClick={() => onMetric("visitors")} />
              </div>
              {showWeek ? (
                <div className="seg shape-ctrl" role="group" aria-label={copy.chartGrain}>
                  <SegButton on={grain === "day"} label={copy.chartDay} onClick={() => onGrain("day")} />
                  <SegButton on={grain === "week"} label={copy.chartWeek} onClick={() => onGrain("week")} />
                </div>
              ) : null}
            </div>
            {chartable ? (
              <>
                <div className="chart-legend">
                  {metric !== "visitors" ? <span><i className="swatch views" />{copy.chartViews}</span> : null}
                  {metric !== "views" ? <span><i className="swatch visits" />{copy.chartVisitors}</span> : null}
                  {compare ? <span><i className="swatch prev" />{copy.chartPrev}</span> : null}
                </div>
                <DualChart points={points} metric={metric} compare={compare} copy={copy} locale={locale} />
              </>
            ) : (
              <div className="empty">
                <h2>{copy.noVisitorData}</h2>
              </div>
            )}
          </section>
          <div className="grid-2">
            <RankCard title={copy.topPages} rows={model.pages} locale={locale} empty={copy.noGroups} action={copy.toAcquisition} onAction={onAcquisition} />
            <RankCard title={copy.topCountries} rows={model.countries} locale={locale} empty={copy.noGroups} action={copy.toCountries} onAction={onCountries} />
          </div>
        </>
      )}
    </>
  );
}

function AcquisitionPanel({
  copy,
  locale,
  model,
  compare,
  pill,
  utmMode,
  onPill,
  onUtm,
}: {
  copy: AdminCopy;
  locale: Locale;
  model: SuiteModel;
  compare: boolean;
  pill: Pill;
  utmMode: UtmMode;
  onPill: (pill: Pill) => void;
  onUtm: (mode: UtmMode) => void;
}) {
  const pills: { id: Pill; label: string }[] = [
    { id: "referrer", label: copy.pillReferrer },
    { id: "utm", label: copy.pillUtm },
    { id: "country", label: copy.pillCountries },
    { id: "locale", label: copy.pillLocales },
    { id: "device", label: copy.pillDevices },
  ];
  const rows = pill === "referrer" ? model.referrers : pill === "country" ? model.countries : pill === "locale" ? model.locales : pill === "device" ? model.devices : utmMode === "source" ? model.utmSource : utmMode === "medium" ? model.utmMedium : utmMode === "campaign" ? model.utmCampaign : model.utmCombo;
  return (
    <section className="card shape-card">
      <div className="pills" role="group" aria-label={copy.tabAcquisition}>
        {pills.map((item) => (
          <button key={item.id} type="button" className={pill === item.id ? "pill is-on shape-pill" : "pill shape-pill"} aria-pressed={pill === item.id} onClick={() => onPill(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      {pill === "utm" ? (
        <div className="seg shape-ctrl" role="group" aria-label={copy.pillUtm}>
          <SegButton on={utmMode === "combo"} label={copy.utmCombo} onClick={() => onUtm("combo")} />
          <SegButton on={utmMode === "source"} label={copy.utmSource} onClick={() => onUtm("source")} />
          <SegButton on={utmMode === "medium"} label={copy.utmMedium} onClick={() => onUtm("medium")} />
          <SegButton on={utmMode === "campaign"} label={copy.utmCampaign} onClick={() => onUtm("campaign")} />
        </div>
      ) : null}
      {rows.length === 0 ? <EmptyNote title={copy.noGroups} /> : <MeasureTable copy={copy} locale={locale} rows={rows} compare={compare} combo={pill === "utm" && utmMode === "combo"} filename={`emporobot-analytics-acquisition-${model.range.from}-${model.range.to}.csv`} />}
    </section>
  );
}

function MarketplacePanel({ copy, locale, model, compare }: { copy: AdminCopy; locale: Locale; model: SuiteModel; compare: boolean }) {
  const [segment, setSegment] = useState<"top" | "zero">("top");
  return (
    <>
      <section className="card shape-card" style={{ marginBottom: "var(--space-4)" }}>
        <h2>{copy.topListings}</h2>
        {model.listings.length === 0 ? <EmptyNote title={copy.noGroups} /> : <ListingTable copy={copy} locale={locale} rows={model.listings} compare={compare} />}
      </section>
      <div className="grid-2">
        <section className="card shape-card">
          <h2>{copy.topCategories}</h2>
          {model.categories.length === 0 ? <EmptyNote title={copy.noGroups} /> : <SimpleBars rows={model.categories} locale={locale} />}
        </section>
        <section className="card shape-card">
          <h2>{copy.enquiryPages}</h2>
          {model.enquiryPages.length === 0 ? <EmptyNote title={copy.noGroups} /> : <SimpleBars rows={model.enquiryPages} locale={locale} count="pageviews" />}
        </section>
      </div>
      <section className="card shape-card">
        <div className="card-head">
          <h2>{segment === "top" ? copy.searchTop : copy.searchZero}</h2>
          <div className="seg shape-ctrl" role="group" aria-label={copy.tabMarketplace}>
            <SegButton on={segment === "top"} label={copy.searchTop} onClick={() => setSegment("top")} />
            <SegButton on={segment === "zero"} label={copy.searchZero} onClick={() => setSegment("zero")} />
          </div>
        </div>
        <p className="fhint">{segment === "top" ? copy.searchHintNew : copy.searchZeroLead}</p>
        <SearchTable copy={copy} locale={locale} label={segment === "top" ? copy.searchTop : copy.searchZero} rows={segment === "top" ? model.searches : model.zeroSearches} total={model.searches.reduce((sum, row) => sum + row.searches, 0)} filename={`emporobot-analytics-${segment === "top" ? "search" : "zero"}-${model.range.from}-${model.range.to}.csv`} />
      </section>
    </>
  );
}

function EventsPanel({ copy, locale, model, compare }: { copy: AdminCopy; locale: Locale; model: SuiteModel; compare: boolean }) {
  return (
    <>
      <section className="card shape-card" style={{ marginBottom: "var(--space-4)" }}>
        <div className="card-head">
          <h2>{copy.eventsTitle}</h2>
        </div>
        <p className="fhint">{copy.eventsLead}</p>
        <TableScroll label={copy.eventsTitle}>
          <table className="data analytics-table">
            <thead>
              <tr>
                <th>{copy.colEvent}</th>
                <th>{copy.colStatus}</th>
                <th className="num">{copy.colVolume}</th>
                {compare ? <th className="num">{copy.colDelta}</th> : null}
                <th>{copy.colSpark}</th>
                <th>{copy.colLastSeen}</th>
              </tr>
            </thead>
            <tbody>
              {model.events.map((row) => (
                <tr key={row.name}>
                  <td className="code" data-label={copy.colEvent}>{row.name}</td>
                  <td data-label={copy.colStatus}>
                    <span className={row.status === "active" ? "badge badge-on shape-pill" : "badge badge-wait shape-pill"}>{row.status === "active" ? copy.statusActive : copy.statusWaiting}</span>
                  </td>
                  <td className="num" data-label={copy.colVolume}>{row.volume == null ? "—" : formatCount(row.volume, locale)}</td>
                  {compare ? <td className="num" data-label={copy.colDelta}>{row.volume == null || row.previous == null ? "—" : <DeltaView delta={countDelta(row.volume, row.previous, locale, copy)} />}</td> : null}
                  <td data-label={copy.colSpark}>{row.spark.length > 0 ? <Spark values={row.spark} /> : "—"}</td>
                  <td data-label={copy.colLastSeen}>{row.lastSeen ? formatStamp(row.lastSeen, locale) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </section>
      <div className="funnels">
        {model.funnels.map((funnel) => (
          <FunnelBlock key={funnel.id} copy={copy} locale={locale} funnel={funnel} />
        ))}
      </div>
    </>
  );
}

function FunnelBlock({ copy, locale, funnel }: { copy: AdminCopy; locale: Locale; funnel: FunnelView }) {
  const title = funnel.id === "waitlist" ? copy.funnelWaitlist : funnel.id === "listing" ? copy.funnelListing : copy.funnelEnquiry;
  const quiet = funnel.steps.every((step) => step.count === 0);
  return (
    <section className="card shape-card">
      <h2>{title}</h2>
      <div className={quiet && funnel.id === "inquiry" ? "funnel funnel-off" : "funnel"}>
        {funnel.steps.map((step) => (
          <div key={step.id} className={step.last ? "funnel-step is-last shape-ctrl" : "funnel-step shape-ctrl"} style={{ ["--p" as string]: `${step.width}%` }}>
            <span className="lab">{step.label}</span>
            <strong>{formatCount(step.count, locale)}</strong>
            <div className="rates">
              <span>{step.convTotal == null ? "—" : copy.convTotal(step.convTotal === 100 ? "100" : percentNumber(step.convTotal, locale))}</span>
              <span>{step.convStep == null ? "—" : copy.convStep(step.convStep === 100 ? "100" : percentNumber(step.convStep, locale))}</span>
              <span>{step.drop == null ? "—" : copy.dropStep(percentNumber(step.drop, locale))}</span>
            </div>
            <div className="funnel-bar" aria-hidden="true"><span style={{ width: `${step.width}%` }} /></div>
          </div>
        ))}
      </div>
      {funnel.id === "inquiry" ? <p className="fhint">{copy.funnelEnquiryNote}</p> : null}
    </section>
  );
}

function DualChart({
  points,
  metric,
  compare,
  copy,
  locale,
}: {
  points: SeriesPoint[];
  metric: Metric;
  compare: boolean;
  copy: AdminCopy;
  locale: Locale;
}) {
  const [active, setActive] = useState(points.length - 1);
  const values = points.flatMap((point) => {
    const list = [];
    if (metric !== "visitors") list.push(point.views, compare ? point.prevViews : 0);
    if (metric !== "views") list.push(point.visitors, compare ? point.prevVisitors : 0);
    return list;
  });
  const max = niceMax(Math.max(...values, 0));
  const frame = (plot: PlotBox, className: string) => (
    <ChartFrame
      className={className}
      plot={plot}
      points={points}
      metric={metric}
      compare={compare}
      copy={copy}
      locale={locale}
      max={max}
      active={active}
      onActive={setActive}
    />
  );
  return (
    <>
      {frame(DESKTOP_PLOT, "chart-wide")}
      {frame(MOBILE_PLOT, "chart-narrow")}
    </>
  );
}

function ChartFrame({
  className,
  plot,
  points,
  metric,
  compare,
  copy,
  locale,
  max,
  active,
  onActive,
}: {
  className: string;
  plot: PlotBox;
  points: SeriesPoint[];
  metric: Metric;
  compare: boolean;
  copy: AdminCopy;
  locale: Locale;
  max: number;
  active: number;
  onActive: (index: number) => void;
}) {
  const refs = useRef<Array<SVGRectElement | null>>([]);
  const views = coords(points.map((point) => point.views), max, plot);
  const visitors = coords(points.map((point) => point.visitors), max, plot);
  const prevViews = coords(points.map((point) => point.prevViews), max, plot);
  const prevVisitors = coords(points.map((point) => point.prevVisitors), max, plot);
  const index = Math.min(Math.max(active, 0), points.length - 1);
  const point = points[index];
  const focus = views[index] ?? { x: plot.left, y: plot.bottom };

  function onKey(event: KeyboardEvent<SVGRectElement>, at: number) {
    const next = moveIndex(at, points.length, event.key);
    if (next == null) return;
    event.preventDefault();
    onActive(next);
    refs.current[next]?.focus();
  }

  return (
    <div className={`chart-wrap ${className}`}>
      <svg className="chart" viewBox={`0 0 ${plot.vbW} ${plot.vbH}`} role="group" aria-label={copy.chartDualLabel(points[0]?.label ?? "", points[points.length - 1]?.label ?? "")}>
        {[0, 1, 2, 3, 4].map((tick) => {
          const value = Math.round((max / 4) * (4 - tick));
          const y = plot.top + ((plot.bottom - plot.top) / 4) * tick;
          return (
            <g key={tick}>
              <line x1={plot.left} y1={y} x2={plot.right} y2={y} stroke="currentColor" strokeOpacity="0.1" />
              <text x={plot.left - 6} y={y + 3} textAnchor="end" fill="currentColor" fontSize={plot.font} fontFamily="Geist Mono, ui-monospace, monospace" opacity="0.65">{formatExact(value, locale)}</text>
            </g>
          );
        })}
        {points.map((item, at) => {
          const stride = Math.max(1, Math.ceil(points.length / plot.labelBudget));
          const last = at === points.length - 1;
          if (at % stride !== 0 && !last) return null;
          if (!last && points.length - 1 - at < stride / 2) return null;
          const first = at === 0;
          return (
            <text className="axis-x" key={item.key} x={views[at]?.x ?? plot.left} y={plot.bottom + 16} textAnchor={last ? "end" : first ? "start" : "middle"} fill="currentColor" fontSize={plot.font} fontFamily="Geist Mono, ui-monospace, monospace" opacity="0.7">
              {/^\d{4}-\d{2}-\d{2}$/.test(item.key) ? formatAxisDay(item.key, locale) : item.label}
            </text>
          );
        })}
        {metric !== "visitors" ? <path d={areaPath(views, plot.bottom)} fill="var(--color-accent-text)" fillOpacity="0.12" /> : null}
        {compare && metric !== "visitors" ? <path d={linePath(prevViews)} fill="none" stroke="var(--color-text-tertiary)" strokeWidth="1.6" strokeDasharray="4 3.5" opacity="0.85" /> : null}
        {compare && metric !== "views" ? <path d={linePath(prevVisitors)} fill="none" stroke="var(--color-sand)" strokeWidth="1.5" strokeDasharray="4 3.5" opacity="0.55" /> : null}
        {metric !== "visitors" ? <path d={linePath(views)} fill="none" stroke="var(--color-accent-text)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {metric !== "views" ? <path d={linePath(visitors)} fill="none" stroke="var(--color-sand)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" /> : null}
        <line x1={focus.x} y1={plot.top} x2={focus.x} y2={plot.bottom} stroke="var(--color-accent-text)" strokeOpacity="0.28" />
        {points.map((item, at) => {
          const width = points.length === 1 ? plot.right - plot.left : (plot.right - plot.left) / (points.length - 1);
          const x = (views[at]?.x ?? plot.left) - width / 2;
          return (
            <rect
              key={item.key}
              ref={(node) => {
                refs.current[at] = node;
              }}
              className="hit"
              x={Math.max(plot.left, x)}
              y={plot.top}
              width={Math.max(8, width)}
              height={plot.bottom - plot.top}
              fill="transparent"
              tabIndex={at === index ? 0 : -1}
              role="button"
              aria-label={item.label}
              onMouseEnter={() => onActive(at)}
              onFocus={() => onActive(at)}
              onKeyDown={(event) => onKey(event, at)}
            />
          );
        })}
      </svg>
      {point ? (
        <div className="tooltip shape-card" role="tooltip" style={focus.x > plot.left + (plot.right - plot.left) * 0.62 ? { top: "0.75rem", left: "auto", right: `${((plot.vbW - focus.x) / plot.vbW) * 100}%` } : { top: "0.75rem", left: `${(focus.x / plot.vbW) * 100}%` }}>
          <div className="t-date">{point.label}</div>
          {metric !== "visitors" ? <Tip label={copy.chartViews} value={formatCount(point.views, locale)} /> : null}
          {compare && metric !== "visitors" ? <Tip label={copy.chartPrev} value={formatCount(point.prevViews, locale)} /> : null}
          {compare && metric !== "visitors" ? <Tip label={copy.colDelta} value={<DeltaView delta={countDelta(point.views, point.prevViews, locale, copy)} />} /> : null}
          {metric !== "views" ? <Tip label={copy.chartVisitors} value={formatCount(point.visitors, locale)} /> : null}
          {compare && metric !== "views" ? <Tip label={copy.chartPrev} value={formatCount(point.prevVisitors, locale)} /> : null}
        </div>
      ) : null}
    </div>
  );
}

function MeasureTable({
  copy,
  locale,
  rows,
  compare,
  combo,
  filename,
}: {
  copy: AdminCopy;
  locale: Locale;
  rows: MeasureRow[];
  compare: boolean;
  combo: boolean;
  filename: string;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: "ascending" | "descending" }>({ key: "visitors", dir: "descending" });
  const [size, setSize] = useState<25 | 50 | "all">(25);
  const filtered = rows.filter((row) => row.label.toLowerCase().includes(query.trim().toLowerCase()));
  const sorted = sortMeasures(filtered, sort, locale);
  const visible = size === "all" ? sorted : sorted.slice(0, size);
  const whole = rows.reduce((sum, row) => sum + row.pageviews, 0);
  function toggle(key: SortKey) {
    setSort((current) => ({ key, dir: current.key === key && current.dir === "descending" ? "ascending" : "descending" }));
  }
  function exportTable() {
    downloadCsv(filename, toCsv(measureHeaders(copy, compare, combo), sorted.map((row) => measureCells(row, whole, locale, copy, compare, combo))));
  }
  return (
    <>
      <div className="table-tools">
        <input className="input shape-ctrl" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.filterTable} aria-label={copy.filterTable} />
        <div className="seg shape-ctrl" role="group" aria-label={copy.rowsLabel}>
          <SegButton on={size === 25} label={copy.rows25} onClick={() => setSize(25)} />
          <SegButton on={size === 50} label={copy.rows50} onClick={() => setSize(50)} />
          <SegButton on={size === "all"} label={copy.rowsAll} onClick={() => setSize("all")} />
        </div>
        <button type="button" className="btn btn-ghost shape-ctrl" onClick={exportTable}>{copy.exportTable}</button>
      </div>
      <TableScroll label={copy.tabAcquisition}>
        <table className="data analytics-table">
          <thead>
            <tr>
              {combo ? (
                <>
                  <SortTh label={copy.colSource} sort={sort} id="label" onSort={toggle} />
                  <th>{copy.colMedium}</th>
                  <th>{copy.colCampaign}</th>
                </>
              ) : (
                <SortTh label={copy.colDimension} sort={sort} id="label" onSort={toggle} />
              )}
              <SortTh label={copy.colVisitors} sort={sort} id="visitors" onSort={toggle} numeric />
              <SortTh label={copy.colPageviews} sort={sort} id="pageviews" onSort={toggle} numeric />
              <SortTh label={copy.colShare} sort={sort} id="share" onSort={toggle} numeric />
              {compare ? <SortTh label={copy.colDelta} sort={sort} id="delta" onSort={toggle} numeric /> : null}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const comboRow = row as ComboRow;
              return (
                <tr key={row.key}>
                  {combo ? (
                    <>
                      <td data-label={copy.colSource}>{comboRow.source}</td>
                      <td data-label={copy.colMedium}>{comboRow.medium}</td>
                      <td data-label={copy.colCampaign}>{comboRow.campaign}</td>
                    </>
                  ) : (
                    <td data-label={copy.colDimension}>{row.label}</td>
                  )}
                  <td className="num" data-label={copy.colVisitors}>{formatCount(row.visitors, locale)}</td>
                  <td className="num" data-label={copy.colPageviews}>{formatCount(row.pageviews, locale)}</td>
                  <td className="num" data-label={copy.colShare}>
                    <span className="mini"><span className="track shape-pill"><span className="fill shape-pill" style={{ width: `${shareWidth(row.pageviews, whole)}%` }} /></span>{shareText(row.pageviews, whole, locale)}</span>
                  </td>
                  {compare ? <td className="num" data-label={copy.colDelta}><DeltaView delta={countDelta(row.visitors, row.prevVisitors, locale, copy)} /></td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      <p className="pager">{visible.length} / {filtered.length}</p>
    </>
  );
}

function ListingTable({ copy, locale, rows, compare }: { copy: AdminCopy; locale: Locale; rows: ListingRow[]; compare: boolean }) {
  const sorted = [...rows].sort((a, b) => b.views - a.views || a.title.localeCompare(b.title, locale));
  return (
    <TableScroll label={copy.topListings}>
      <table className="data analytics-table">
        <thead>
          <tr>
            <th>{copy.colTitle}</th>
            <th>{copy.colSlug}</th>
            <th className="num">{copy.colListingViews}</th>
            <th className="num">{copy.colEnquiries}</th>
            <th className="num">{copy.colEnquiryRate}</th>
            {compare ? <th className="num">{copy.colDelta}</th> : null}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.path}>
              <td data-label={copy.colTitle}>{row.title}</td>
              <td className="code" data-label={copy.colSlug}>{row.path}</td>
              <td className="num" data-label={copy.colListingViews}>{formatCount(row.views, locale)}</td>
              <td className="num" data-label={copy.colEnquiries}>{formatCount(row.enquiries, locale)}</td>
              <td className="num" data-label={copy.colEnquiryRate}>{row.views >= 5 && row.enquiries >= 5 ? `${percentNumber((row.enquiries / row.views) * 100, locale)} %` : "—"}</td>
              {compare ? <td className="num" data-label={copy.colDelta}><DeltaView delta={countDelta(row.views, row.prevViews, locale, copy)} /></td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

function SearchTable({
  copy,
  locale,
  label,
  rows,
  total,
  filename,
}: {
  copy: AdminCopy;
  locale: Locale;
  label: string;
  rows: SearchRow[];
  total: number;
  filename: string;
}) {
  const sorted = [...rows].sort((a, b) => b.searches - a.searches || a.term.localeCompare(b.term, locale));
  return (
    <>
      {sorted.length === 0 ? <EmptyNote title={copy.noGroups} /> : (
        <TableScroll label={label}>
          <table className="data analytics-table">
            <thead>
              <tr>
                <th>{copy.searchTerm}</th>
                <th className="num">{copy.searchCount}</th>
                <th className="num">{copy.avgHits}</th>
                <th className="num">{copy.colShare}</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr key={row.term}>
                  <td data-label={copy.searchTerm}>{row.term}</td>
                  <td className="num" data-label={copy.searchCount}>{formatCount(row.searches, locale)}</td>
                  <td className="num" data-label={copy.avgHits}>{averageText(row.resultSum, row.measured, locale)}</td>
                  <td className="num" data-label={copy.colShare}>{shareText(row.searches, total, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      <button
        type="button"
        className="btn btn-ghost shape-ctrl"
        onClick={() =>
          downloadCsv(
            filename,
            toCsv(
              [copy.searchTerm, copy.searchCount, copy.avgHits, copy.colShare],
              sorted.map((row) => [row.term, formatCount(row.searches, locale), averageText(row.resultSum, row.measured, locale), shareText(row.searches, total, locale)]),
            ),
          )
        }
      >
        {copy.exportTable}
      </button>
    </>
  );
}

function RankCard({
  title,
  rows,
  locale,
  empty,
  action,
  onAction,
}: {
  title: string;
  rows: MeasureRow[];
  locale: Locale;
  empty: string;
  action: string;
  onAction: () => void;
}) {
  const top = [...rows].sort((a, b) => b.pageviews - a.pageviews || a.label.localeCompare(b.label, locale)).slice(0, 5);
  const max = Math.max(...top.filter((row) => row.pageviews >= 5).map((row) => row.pageviews), 0);
  return (
    <section className="card shape-card">
      <div className="card-head">
        <h2>{title}</h2>
        <button type="button" className="card-link" onClick={onAction}>{action}</button>
      </div>
      {top.length === 0 ? <EmptyNote title={empty} /> : (
        <div className="bars">
          {top.map((row) => (
            <div className="bar-row" key={row.key}>
              <span className="lab">{row.label}</span>
              <span className="track shape-pill"><span className="fill shape-pill" style={{ width: `${row.pageviews < 5 || max <= 0 ? 12 : Math.max(8, Math.round((row.pageviews / max) * 100))}%` }} /></span>
              <span className="num">{formatCount(row.pageviews, locale)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function SimpleBars({ rows, locale, count = "pageviews" }: { rows: MeasureRow[]; locale: Locale; count?: "pageviews" | "visitors" }) {
  const sorted = [...rows].sort((a, b) => (count === "pageviews" ? b.pageviews - a.pageviews : b.visitors - a.visitors) || a.label.localeCompare(b.label, locale)).slice(0, 8);
  const max = Math.max(...sorted.map((row) => (count === "pageviews" ? row.pageviews : row.visitors)), 0);
  return (
    <div className="bars">
      {sorted.map((row) => {
        const value = count === "pageviews" ? row.pageviews : row.visitors;
        return (
          <div className="bar-row" key={row.key}>
            <span className="lab">{row.label}</span>
            <span className="track shape-pill"><span className="fill shape-pill" style={{ width: `${value < 5 || max <= 0 ? 12 : Math.max(8, Math.round((value / max) * 100))}%` }} /></span>
            <span className="num">{formatCount(value, locale)}</span>
          </div>
        );
      })}
    </div>
  );
}

function Kpi({ k, value, delta, hint }: { k: string; value: string; delta?: Delta | null; hint?: string }) {
  return (
    <article className="kpi shape-card">
      <div className="k">{k}</div>
      <div className="v">{value}</div>
      {delta ? <DeltaView delta={delta} /> : null}
      {hint ? <span className="hint">{hint}</span> : null}
    </article>
  );
}

function DeltaView({ delta }: { delta: Delta | null }) {
  if (!delta) return <span className="delta flat">—</span>;
  return <span className={`delta ${delta.direction}`} title={delta.title}>{delta.text}</span>;
}

function Spark({ values, className = "spark" }: { values: number[]; className?: string }) {
  const width = className === "spark-lg" ? 160 : 88;
  const height = className === "spark-lg" ? 48 : 22;
  const max = Math.max(...values, 1);
  const step = values.length <= 1 ? 0 : width / (values.length - 1);
  const d = values.map((value, index) => {
    const x = Math.round(step * index * 10) / 10;
    const y = Math.round((height - 3 - (value / max) * (height - 6)) * 10) / 10;
    return `${index === 0 ? "M" : "L"}${x},${y}`;
  }).join(" ");
  return (
    <svg className={className} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {values.some((value) => value > 0) ? <path d={d} fill="none" stroke="var(--color-accent-text)" strokeWidth="1.6" /> : null}
    </svg>
  );
}

function SegButton({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return <button type="button" className={on ? "is-on" : undefined} aria-pressed={on} onClick={onClick}>{label}</button>;
}

function SortTh({
  label,
  sort,
  id,
  onSort,
  numeric,
}: {
  label: string;
  sort: { key: SortKey; dir: "ascending" | "descending" };
  id: SortKey;
  onSort: (key: SortKey) => void;
  numeric?: boolean;
}) {
  const active = sort.key === id;
  return (
    <th className={numeric ? "num" : undefined} aria-sort={active ? sort.dir : "none"}>
      <button type="button" onClick={() => onSort(id)}>{label}</button>
    </th>
  );
}

function Tip({ label, value }: { label: string; value: ReactNode }) {
  return <div className="t-row"><span>{label}</span><span>{value}</span></div>;
}

function EmptyNote({ title }: { title: string }) {
  return <div className="empty"><h2>{title}</h2></div>;
}

function TableScroll({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={label}>
      {children}
    </div>
  );
}

function countDelta(current: number, previous: number, locale: Locale, copy: AdminCopy): Delta | null {
  if (!copy || current < 5 || previous < 5 || previous === 0) return null;
  const rounded = Math.round(((current - previous) / previous) * 1000) / 10;
  const title = copy.deltaAgainst(formatCount(current, locale), formatCount(previous, locale));
  if (rounded === 0) return { text: "0 %", direction: "flat", title };
  const number = Math.abs(rounded).toLocaleString(locale === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (rounded > 0) return { text: `▲ +${number} %`, direction: "up", title };
  return { text: `▼ −${number} %`, direction: "down", title };
}

function sortMeasures(rows: MeasureRow[], sort: { key: SortKey; dir: "ascending" | "descending" }, locale: Locale) {
  const dir = sort.dir === "ascending" ? 1 : -1;
  const whole = rows.reduce((sum, row) => sum + row.pageviews, 0);
  return [...rows].sort((a, b) => {
    if (sort.key === "label") return a.label.localeCompare(b.label, locale) * dir;
    const left = sortValue(a, sort.key, whole);
    const right = sortValue(b, sort.key, whole);
    const hide = (value: number) => value > 0 && value < 5;
    if (hide(left) && hide(right)) return a.label.localeCompare(b.label, locale);
    if (hide(left)) return 1;
    if (hide(right)) return -1;
    if (left !== right) return (left - right) * dir;
    return a.label.localeCompare(b.label, locale);
  });
}

function sortValue(row: MeasureRow, key: SortKey, whole: number) {
  if (key === "visitors") return row.visitors;
  if (key === "pageviews" || key === "share") return row.pageviews > 0 && row.pageviews < 5 ? row.pageviews : whole <= 0 ? 0 : row.pageviews;
  if (key === "delta") return row.prevVisitors < 5 || row.visitors < 5 ? 0 : row.visitors - row.prevVisitors;
  return 0;
}

function shareWidth(part: number, whole: number) {
  if (part < 5 || whole <= 0) return 12;
  return Math.max(8, Math.round((part / whole) * 100));
}

function measureHeaders(copy: AdminCopy, compare: boolean, combo: boolean) {
  const head: string[] = combo ? [copy.colSource, copy.colMedium, copy.colCampaign] : [copy.colDimension];
  head.push(copy.colVisitors, copy.colPageviews, copy.colShare);
  if (compare) head.push(copy.colDelta);
  return head;
}

function measureCells(row: MeasureRow, whole: number, locale: Locale, copy: AdminCopy, compare: boolean, combo: boolean) {
  const comboRow = row as ComboRow;
  const cells = combo ? [comboRow.source, comboRow.medium, comboRow.campaign] : [row.label];
  cells.push(formatCount(row.visitors, locale), formatCount(row.pageviews, locale), shareText(row.pageviews, whole, locale));
  if (compare) cells.push(countDelta(row.visitors, row.prevVisitors, locale, copy)?.text ?? "—");
  return cells;
}

function tableFor(
  tab: SuiteTab,
  model: SuiteModel,
  copy: AdminCopy,
  locale: Locale,
  compare: boolean,
  pill: Pill,
  utmMode: UtmMode,
) {
  if (tab === "overview") {
    return {
      headers: [copy.chartDay, copy.chartViews, copy.chartVisitors, `${copy.chartViews} ${copy.chartPrev}`, `${copy.chartVisitors} ${copy.chartPrev}`],
      rows: model.series.map((point) => [
        point.label,
        formatCount(point.views, locale),
        formatCount(point.visitors, locale),
        compare ? formatCount(point.prevViews, locale) : "—",
        compare ? formatCount(point.prevVisitors, locale) : "—",
      ]),
    };
  }
  if (tab === "acquisition") {
    const rows = pill === "referrer" ? model.referrers : pill === "country" ? model.countries : pill === "locale" ? model.locales : pill === "device" ? model.devices : utmMode === "source" ? model.utmSource : utmMode === "medium" ? model.utmMedium : utmMode === "campaign" ? model.utmCampaign : model.utmCombo;
    const whole = rows.reduce((sum, row) => sum + row.pageviews, 0);
    const combo = pill === "utm" && utmMode === "combo";
    return { headers: measureHeaders(copy, compare, combo), rows: rows.map((row) => measureCells(row, whole, locale, copy, compare, combo)) };
  }
  if (tab === "marketplace") {
    return {
      headers: [copy.colTitle, copy.colSlug, copy.colListingViews, copy.colEnquiries],
      rows: model.listings.map((row) => [row.title, row.path, formatCount(row.views, locale), formatCount(row.enquiries, locale)]),
    };
  }
  return {
    headers: [copy.colEvent, copy.colStatus, copy.colVolume, copy.colLastSeen],
    rows: model.events.map((row: EventRow) => [
      row.name,
      row.status === "active" ? copy.statusActive : copy.statusWaiting,
      row.volume == null ? "—" : formatCount(row.volume, locale),
      row.lastSeen ? formatStamp(row.lastSeen, locale) : "—",
    ]),
  };
}

type PlotBox = {
  vbW: number;
  vbH: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  font: number;
  labelBudget: number;
};

const DESKTOP_PLOT: PlotBox = { vbW: 640, vbH: 210, left: 48, right: 592, top: 16, bottom: 172, font: 11, labelBudget: 7 };
const MOBILE_PLOT: PlotBox = { vbW: 320, vbH: 228, left: 54, right: 304, top: 14, bottom: 186, font: 14, labelBudget: 4 };

function coords(values: number[], max: number, plot: PlotBox) {
  const step = values.length <= 1 ? 0 : (plot.right - plot.left) / (values.length - 1);
  return values.map((value, index) => ({
    x: Math.round((plot.left + step * index) * 10) / 10,
    y: Math.round((plot.bottom - (max <= 0 ? 0 : (value / max) * (plot.bottom - plot.top))) * 10) / 10,
  }));
}

function linePath(points: { x: number; y: number }[]) {
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
}

function areaPath(points: { x: number; y: number }[], bottom: number) {
  if (points.length === 0) return "";
  const last = points[points.length - 1]!;
  const first = points[0]!;
  return `${linePath(points)} L${last.x},${bottom} L${first.x},${bottom} Z`;
}

function niceMax(value: number) {
  if (value <= 0) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  const scaled = value / pow;
  const nice = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return nice * pow;
}

function rangeMessage(copy: AdminCopy, error: RangeError) {
  if (error === "order") return copy.rangeOrder;
  if (error === "future") return copy.rangeFuture;
  if (error === "span") return copy.rangeSpan;
  return copy.rangeInvalid;
}
