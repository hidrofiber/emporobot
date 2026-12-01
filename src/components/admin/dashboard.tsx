import type { FormEvent } from "react";
import type { Locale } from "@/i18n/routing";
import type { VisitorModel } from "@/lib/admin/analytics";
import { formatExact, type AdminCopy } from "@/lib/admin/copy";
import { formatDay, type RangeError, type RangePreset } from "@/lib/admin/dates";
import type { OverviewCounts } from "@/lib/admin/ops";
import { opsCopy } from "@/lib/admin/ops-copy";
import type { AdminView } from "./shell";
import { Icon } from "./icons";

const FILLS = ["fill-1", "fill-2", "fill-3", "fill-4", "fill-5"] as const;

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
          <div className="seg shape-ctrl" role="group" aria-label={copy.period}>
            <PeriodButton preset={preset} id="7" label={copy.days7} onPreset={onPreset} />
            <PeriodButton preset={preset} id="30" label={copy.days30} onPreset={onPreset} />
            <PeriodButton preset={preset} id="90" label={copy.days90} onPreset={onPreset} />
            <PeriodButton preset={preset} id="custom" label={copy.custom} onPreset={onPreset} />
          </div>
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
      {figureStatus === "loading" ? <p className="status-line" role="status">{copy.loadingFigures}</p> : null}
      {figureStatus === "error" ? (
        <div className="empty shape-card">
          <h2>{copy.figuresFailed}</h2>
        </div>
      ) : null}
      {figureStatus === "ready" && model ? (
        view === "overview" ? (
          <Overview copy={copy} locale={locale} model={model} errorText={errorText} errorDetail={errorDetail} errorAlert={errorAlert} systemText={systemText} systemDetail={systemDetail} systemAlert={systemAlert} counts={counts} countsStatus={countsStatus} onOpenLog={onOpenLog} />
        ) : (
          <Visitors copy={copy} model={model} />
        )
      ) : null}
      <p className="page-note">{copy.pageNote}</p>
    </>
  );
}

function Overview({
  copy,
  locale,
  model,
  errorText,
  errorDetail,
  errorAlert,
  systemText,
  systemDetail,
  systemAlert,
  counts,
  countsStatus,
  onOpenLog,
}: {
  copy: AdminCopy;
  locale: Locale;
  model: VisitorModel;
  errorText: string;
  errorDetail: string;
  errorAlert: boolean;
  systemText: string;
  systemDetail: string;
  systemAlert: boolean;
  counts: OverviewCounts | null;
  countsStatus: "loading" | "ready" | "error";
  onOpenLog: () => void;
}) {
  const ops = opsCopy(locale);
  const ready = countsStatus === "ready" && counts;
  const value = (number: number) => (ready ? formatExact(number, locale) : "—");
  const unread = countsStatus === "error" ? copy.errorsUnread : copy.loadingFigures;
  return (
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
  );
}

function registrationDetail(ops: ReturnType<typeof opsCopy>, counts: OverviewCounts) {
  if (counts.registrations === 0 && counts.registrationsPrior === 0) return ops.noNewAccounts;
  return ops.vsPrior(counts.registrations - counts.registrationsPrior);
}

function Visitors({ copy, model }: { copy: AdminCopy; model: VisitorModel }) {
  if (model.empty) {
    return (
      <section className="card shape-card">
        <h2>
          {copy.visitors} <Cookiefrei label={copy.cookiefrei} />
        </h2>
        <p className="visitor-lead">{copy.visitorLead}</p>
        <div className="empty">
          <h2>{copy.noVisitorData}</h2>
        </div>
      </section>
    );
  }
  return (
    <>
      <section className="card shape-card" style={{ marginBottom: "var(--space-4)" }}>
        <h2>
          {copy.visitors} <Cookiefrei label={copy.cookiefrei} />
        </h2>
        <p className="visitor-lead">{copy.visitorLead}</p>
        {model.line ? (
          <svg className="line" viewBox="0 0 640 160" role="img" aria-label={copy.chartLabel(model.days)}>
            <line x1="8" y1="80" x2="632" y2="80" stroke="currentColor" strokeOpacity="0.12" />
            <path d={model.line.area} fill="var(--color-accent-text)" fillOpacity="0.12" />
            <path d={model.line.line} fill="none" stroke="var(--color-accent-text)" strokeWidth="2.4" strokeLinejoin="round" />
          </svg>
        ) : (
          <div className="empty">
            <h2>{copy.noVisitorData}</h2>
          </div>
        )}
        <p className="klabel" style={{ marginTop: "0.4rem" }}>{copy.chartNote(model.days)}</p>
      </section>
      <div className="grid-3">
        <BarCard title={copy.topPages} items={model.pages} empty={copy.noGroups} />
        <BarCard title={copy.countries} items={model.countries} empty={copy.noGroups} />
        <BarCard title={copy.referrers} items={model.referrers} empty={copy.noGroups} />
      </div>
      <div className="grid-3">
        <BarCard title={copy.utm} items={model.utm} empty={copy.noGroups} />
        <BarCard title={copy.devices} items={model.devices} empty={copy.noGroups} />
        <section className="card shape-card">
          <h2>{copy.searches}</h2>
          {model.searches.length === 0 ? <EmptyNote title={copy.noGroups} /> : <Bars items={model.searches} />}
          <p className="fhint">{copy.searchHint}</p>
        </section>
      </div>
      <div className="grid-2">
        <FunnelCard title={copy.funnelListing} steps={model.listing} empty={copy.noGroups} />
        <FunnelCard title={copy.funnelWaitlist} steps={model.waitlist} empty={copy.noGroups} />
      </div>
    </>
  );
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

function Cookiefrei({ label }: { label: string }) {
  return (
    <span className="cookiefrei shape-pill">
      <Icon name="shield" /> {label}
    </span>
  );
}

function BarCard({ title, items, empty }: { title: string; items: VisitorModel["pages"]; empty: string }) {
  return (
    <section className="card shape-card">
      <h2>{title}</h2>
      {items.length === 0 ? <EmptyNote title={empty} /> : <Bars items={items} />}
    </section>
  );
}

function Bars({ items }: { items: VisitorModel["pages"] }) {
  return (
    <div className="bars">
      {items.map((item, index) => (
        <div className="bar-row" key={item.key}>
          <span className="lab">{item.label}</span>
          <span className="track shape-pill">
            <span className={`fill ${FILLS[index % FILLS.length]} shape-pill`} style={{ width: `${item.width}%` }} />
          </span>
          <span className="num">{item.text}</span>
        </div>
      ))}
    </div>
  );
}

function FunnelCard({ title, steps, empty }: { title: string; steps: VisitorModel["listing"]; empty: string }) {
  return (
    <section className="card shape-card">
      <h2>{title}</h2>
      {steps.length === 0 ? (
        <EmptyNote title={empty} />
      ) : (
        <div className="funnel">
          {steps.map((step) => (
            <div key={step.id} className={step.last ? "funnel-step is-last shape-ctrl" : "funnel-step shape-ctrl"} style={{ ["--p" as string]: `${step.width}%` }}>
              <span>{step.label}</span>
              <strong>{step.text}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function EmptyNote({ title }: { title: string }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
    </div>
  );
}

function rangeMessage(copy: AdminCopy, error: RangeError) {
  if (error === "order") return copy.rangeOrder;
  if (error === "future") return copy.rangeFuture;
  if (error === "span") return copy.rangeSpan;
  return copy.rangeInvalid;
}
