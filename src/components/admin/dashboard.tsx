import type { FormEvent } from "react";
import type { Locale } from "@/i18n/routing";
import type { VisitorModel } from "@/lib/admin/analytics";
import type { LiveSnapshot, SuiteModel } from "@/lib/admin/analytics-suite";
import { formatExact, type AdminCopy } from "@/lib/admin/copy";
import { formatDay, type RangeError, type RangePreset } from "@/lib/admin/dates";
import type { OverviewCounts } from "@/lib/admin/ops";
import { opsCopy } from "@/lib/admin/ops-copy";
import type { AdminView } from "./shell";
import { MiniLive, VisitorsSuite } from "./visitors-suite";

export function AdminDashboard({
  copy,
  locale,
  view,
  preset,
  rangeFrom,
  rangeTo,
  draftFrom,
  draftTo,
  rangeError,
  model,
  figureStatus,
  errorText,
  errorDetail,
  errorAlert,
  systemText,
  systemDetail,
  systemAlert,
  counts,
  countsStatus,
  onOpenLog,
  onView,
  onPreset,
  onDraftFrom,
  onDraftTo,
  onApplyRange,
  suite = null,
  live = null,
  compare = false,
  refreshing = false,
  onCompare = () => undefined,
  onRefresh = () => undefined,
  onOpenAnalysis = () => undefined,
}: {
  copy: AdminCopy;
  locale: Locale;
  view: AdminView;
  preset: RangePreset;
  rangeFrom: string;
  rangeTo: string;
  draftFrom: string;
  draftTo: string;
  rangeError: RangeError | null;
  model: VisitorModel | null;
  figureStatus: "loading" | "ready" | "error";
  errorText: string;
  errorDetail: string;
  errorAlert: boolean;
  systemText: string;
  systemDetail: string;
  systemAlert: boolean;
  counts: OverviewCounts | null;
  countsStatus: "loading" | "ready" | "error";
  onOpenLog: () => void;
  onView: (view: AdminView) => void;
  onPreset: (preset: RangePreset) => void;
  onDraftFrom: (value: string) => void;
  onDraftTo: (value: string) => void;
  onApplyRange: () => void;
  suite?: SuiteModel | null;
  live?: LiveSnapshot | null;
  compare?: boolean;
  refreshing?: boolean;
  onCompare?: () => void;
  onRefresh?: () => void;
  onOpenAnalysis?: () => void;
}) {
  const rangeLabel = `${formatDay(rangeFrom, locale)} – ${formatDay(rangeTo, locale)}`;
  return (
    <>
      <div className="crumb">
        <div>
          <h1>{view === "overview" ? copy.overview : copy.visitors}</h1>
          <p className="sub">{rangeLabel}</p>
        </div>
        <div className="crumb-tools">
          <div className="seg shape-ctrl" role="group" aria-label={copy.viewLabel}>
            <button type="button" className={view === "overview" ? "is-on" : undefined} aria-pressed={view === "overview"} onClick={() => onView("overview")}>{copy.overview}</button>
            <button type="button" className={view === "visitors" ? "is-on" : undefined} aria-pressed={view === "visitors"} onClick={() => onView("visitors")}>{copy.visitors}</button>
          </div>
          {view === "overview" ? (
            <div className="seg shape-ctrl" role="group" aria-label={copy.period}>
              <PeriodButton preset={preset} id="7" label={copy.days7} onPreset={onPreset} />
              <PeriodButton preset={preset} id="30" label={copy.days30} onPreset={onPreset} />
              <PeriodButton preset={preset} id="90" label={copy.days90} onPreset={onPreset} />
              <PeriodButton preset={preset} id="custom" label={copy.custom} onPreset={onPreset} />
            </div>
          ) : null}
        </div>
      </div>
      {view === "overview" && preset === "custom" ? (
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
      {figureStatus === "loading" ? <p className="status-line" role="status">{copy.loadingFigures}</p> : null}
      {figureStatus === "error" ? (
        <div className="empty shape-card">
          <h2>{copy.figuresFailed}</h2>
        </div>
      ) : null}
      {view === "visitors" && !(figureStatus === "loading" && !suite) ? (
        <VisitorsSuite
          copy={copy}
          locale={locale}
          model={suite ?? null}
          preset={preset}
          draftFrom={draftFrom}
          draftTo={draftTo}
          rangeError={rangeError}
          live={live ?? null}
          refreshing={refreshing}
          compare={compare}
          onPreset={onPreset}
          onDraftFrom={onDraftFrom}
          onDraftTo={onDraftTo}
          onApplyRange={onApplyRange}
          onCompare={onCompare}
          onRefresh={onRefresh}
        />
      ) : figureStatus === "ready" && model ? (
        <Overview copy={copy} locale={locale} model={model} suite={suite ?? null} live={live ?? null} errorText={errorText} errorDetail={errorDetail} errorAlert={errorAlert} systemText={systemText} systemDetail={systemDetail} systemAlert={systemAlert} counts={counts} countsStatus={countsStatus} onOpenLog={onOpenLog} onOpenAnalysis={onOpenAnalysis} />
      ) : null}
      <p className="page-note">{copy.pageNote}</p>
    </>
  );
}

function Overview({
  copy,
  locale,
  model,
  suite,
  live,
  errorText,
  errorDetail,
  errorAlert,
  systemText,
  systemDetail,
  systemAlert,
  counts,
  countsStatus,
  onOpenLog,
  onOpenAnalysis,
}: {
  copy: AdminCopy;
  locale: Locale;
  model: VisitorModel;
  suite: SuiteModel | null;
  live: LiveSnapshot | null;
  errorText: string;
  errorDetail: string;
  errorAlert: boolean;
  systemText: string;
  systemDetail: string;
  systemAlert: boolean;
  counts: OverviewCounts | null;
  countsStatus: "loading" | "ready" | "error";
  onOpenLog: () => void;
  onOpenAnalysis: () => void;
}) {
  const ops = opsCopy(locale);
  const ready = countsStatus === "ready" && counts;
  const value = (number: number) => (ready ? formatExact(number, locale) : "—");
  const unread = countsStatus === "error" ? copy.errorsUnread : copy.loadingFigures;
  return (
    <>
    <MiniLive copy={copy} locale={locale} model={suite} live={live} onOpen={onOpenAnalysis} />
    <section className="kpis" aria-label={copy.overview}>
      <Kpi k={copy.visitorsToday} value={model.todayText} detail={model.todayDelta?.text} direction={model.todayDelta?.direction} />
      <Kpi k={copy.viewsInRange} value={model.viewsText} detail={copy.visitorsHint} />
      <Kpi k={copy.visitorsInRange} value={model.visitorsText} detail={copy.visitorsHint} />
      <KpiButton k={copy.errors} value={errorText} detail={errorDetail} direction={errorAlert ? "down" : errorText === "0" ? "up" : undefined} alert={errorAlert} openLabel={copy.openLog} onOpen={onOpenLog} />
      <Kpi k={copy.registrations} value={value(counts?.registrations ?? 0)} detail={ready ? registrationDetail(ops, counts) : unread} direction={ready && counts.registrations > counts.registrationsPrior ? "up" : ready && counts.registrations < counts.registrationsPrior ? "down" : undefined} />
      <Kpi k={copy.activeListings} value={value(counts?.activeListings ?? 0)} detail={ready ? (counts.inReview > 0 ? ops.inReviewDetail(counts.inReview) : ops.noneInReview) : unread} />
      <Kpi k={copy.inquiries} value={value(counts?.inquiries ?? 0)} detail={ready ? ops.inquiriesDetail : unread} />
      <Kpi k={copy.waitlist} value={value(counts?.waitlist ?? 0)} detail={ready ? (counts.waitlist === 0 ? ops.waitlistEmptyTitle : `${formatExact(counts.waitlistDe, locale)} DE · ${formatExact(counts.waitlistEn, locale)} EN`) : unread} />
      <Kpi k={copy.openReports} value={value(counts?.openReports ?? 0)} detail={ready ? (counts.overdueReports > 0 ? ops.overdue : ops.noneOpen) : unread} direction={ready && counts.openReports > 0 ? "down" : undefined} alert={Boolean(ready && counts.openReports > 0)} />
      <KpiButton k={copy.system} value={systemText} detail={systemDetail} direction={systemAlert ? "down" : systemText === "0" ? "up" : undefined} alert={systemAlert} openLabel={copy.openLog} onOpen={onOpenLog} />
    </section>
    </>
  );
}

function registrationDetail(ops: ReturnType<typeof opsCopy>, counts: OverviewCounts) {
  if (counts.registrations === 0 && counts.registrationsPrior === 0) return ops.noNewAccounts;
  return ops.vsPrior(counts.registrations - counts.registrationsPrior);
}

function PeriodButton({ preset, id, label, onPreset }: { preset: RangePreset; id: RangePreset; label: string; onPreset: (preset: RangePreset) => void }) {
  const on = preset === id;
  return (
    <button type="button" className={on ? "is-on" : undefined} aria-pressed={on} onClick={() => onPreset(id)}>
      {label}
    </button>
  );
}

function Kpi({
  k,
  value,
  detail,
  direction,
  alert,
}: {
  k: string;
  value: string;
  detail?: string;
  direction?: "up" | "down";
  alert?: boolean;
}) {
  return (
    <article className={alert ? "kpi shape-card is-alert" : "kpi shape-card"}>
      <div className="k">{k}</div>
      <div className="v">{value}</div>
      {detail ? <div className={direction ? `d ${direction}` : "d"}>{detail}</div> : null}
    </article>
  );
}

function KpiButton({
  k,
  value,
  detail,
  direction,
  alert,
  openLabel,
  onOpen,
}: {
  k: string;
  value: string;
  detail?: string;
  direction?: "up" | "down";
  alert?: boolean;
  openLabel: string;
  onOpen: () => void;
}) {
  return (
    <button type="button" className={alert ? "kpi kpi-link shape-card is-alert" : "kpi kpi-link shape-card"} aria-label={`${k}. ${openLabel}`} onClick={onOpen}>
      <div className="k">{k}</div>
      <div className="v">{value}</div>
      {detail ? <div className={direction ? `d ${direction}` : "d"}>{detail}</div> : null}
    </button>
  );
}

function rangeMessage(copy: AdminCopy, error: RangeError) {
  if (error === "order") return copy.rangeOrder;
  if (error === "future") return copy.rangeFuture;
  if (error === "span") return copy.rangeSpan;
  return copy.rangeInvalid;
}
