import { useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { formatStamp } from "@/lib/admin/dates";
import { actionError, reportClock, type AdminOps, type ReportRow } from "@/lib/admin/ops";
import { reportStatusLabel, type OpsCopy } from "@/lib/admin/ops-copy";
import { notifyModerationDecision } from "@/lib/reports/notify-client";
import { Badge, EmptyState, FilterSelect } from "./ops-ui";

export function ReportsPanel({
  copy,
  locale,
  ops,
  busy,
  notice,
  onRun,
}: {
  copy: OpsCopy;
  locale: Locale;
  ops: AdminOps;
  busy: boolean;
  notice: string | null;
  onRun: (fn: string, args: Record<string, unknown>) => Promise<unknown>;
}) {
  const [status, setStatus] = useState("open");
  const [selected, setSelected] = useState<string | null>(ops.reports.find((row) => row.status !== "closed")?.id ?? null);
  const [text, setText] = useState("");
  const [basis, setBasis] = useState("");
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rows = useMemo(
    () => ops.reports.filter((row) => status === "all" || row.status === status),
    [ops.reports, status],
  );
  const current = rows.find((row) => row.id === selected) ?? rows[0] ?? null;

  const decide = async (row: ReportRow, next: "review" | "closed") => {
    setError(null);
    try {
      await onRun("admin_decide_report", { p_id: row.id, p_status: next, p_reason: text.trim(), p_legal_basis: basis.trim() });
      setText("");
      setBasis("");
      if (next === "closed") void notifyModerationDecision({ report_id: row.id });
    } catch (caught) {
      setError(note(copy, caught));
    }
  };

  return (
    <>
      <div className="crumb">
        <div>
          <h1>{copy.reportsTitle}</h1>
          <p className="sub">{copy.reportsLead}</p>
        </div>
      </div>
      {ops.reports.length === 0 ? <EmptyState title={copy.reportsEmptyTitle} body={copy.reportsEmptyBody} /> : (
        <div className="queue">
          <div>
            <div className="tools">
              <FilterSelect label={copy.statusLabel} value={status} onChange={setStatus} options={[
                { value: "open", label: copy.filterOpen },
                { value: "review", label: copy.filterReview },
                { value: "closed", label: copy.filterClosed },
                { value: "all", label: copy.filterAll },
              ]} />
            </div>
            {rows.length === 0 ? <EmptyState title={copy.noMatchesTitle} body={copy.noMatchesBody} /> : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr><th>{copy.subject}</th><th>{copy.listing}</th><th>{copy.received}</th><th>{copy.deadline}</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const clock = reportClock(row);
                      return (
                        <tr key={row.id} className={current?.id === row.id ? "is-on" : undefined}>
                          <td data-label={copy.subject}>
                            <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => setSelected(row.id)}>{row.subject}</button>
                            <span className="mono">{reportStatusLabel(copy, row.status)}</span>
                          </td>
                          <td data-label={copy.listing}>{row.listingTitle ?? copy.noSource}</td>
                          <td data-label={copy.received}>{formatStamp(row.createdAt, locale)}</td>
                          <td data-label={copy.deadline}>{row.status === "closed" ? copy.closed : <Clock copy={copy} tone={clock.tone} hours={clock.hours} goal={clock.goal} />}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="later-note shape-ctrl">{copy.laterNote}</p>
          </div>
          {current ? (
            <aside className="detail shape-card">
              <p className="klabel">{copy.reportsTitle}</p>
              <h2>{current.subject}</h2>
              <div className="meta">
                <Badge kind="badge-muted">{reportStatusLabel(copy, current.status)}</Badge>
                {current.status !== "closed" ? <Clock copy={copy} {...reportClock(current)} /> : null}
              </div>
              <dl className="dl">
                <dt>{copy.listing}</dt><dd>{current.listingTitle ?? copy.noSource}</dd>
                <dt>{copy.reporter}</dt><dd>{current.reporterName}<br />{current.reporterEmail}</dd>
                <dt>{copy.statement}</dt><dd>{current.statement}</dd>
                <dt>{copy.assurance}</dt><dd>{current.goodFaith ? copy.goodFaith : copy.noGoodFaith}</dd>
              </dl>
              {current.status !== "closed" ? (
                <>
                  <h3 className="flabel">{copy.noticeToReporter}</h3>
                  <TemplateRow
                    label={copy.noticeToReporter}
                    selected={templateId}
                    items={[
                      { id: "reporter-review", label: copy.tplReporterReview, text: copy.tplReporterReviewText },
                      { id: "reporter-clear", label: copy.tplReporterClear, text: copy.tplReporterClearText },
                      { id: "reporter-hidden", label: copy.tplReporterHidden, text: copy.tplReporterHiddenText },
                    ]}
                    onPick={(id, value) => {
                      setTemplateId(id);
                      setText(value);
                    }}
                  />
                  <h3 className="flabel">{copy.noticeToAccount}</h3>
                  <TemplateRow
                    label={copy.noticeToAccount}
                    selected={templateId}
                    items={[
                      { id: "account-condition", label: copy.tplAccountCondition, text: copy.tplAccountConditionText },
                      { id: "account-forbidden", label: copy.templateForbidden, text: copy.tplAccountForbiddenText },
                      { id: "account-rights", label: copy.tplAccountRights, text: copy.tplAccountRightsText },
                      { id: "account-other", label: copy.templateOther, text: copy.tplAccountOtherText },
                    ]}
                    onPick={(id, value) => {
                      setTemplateId(id);
                      setText(value);
                    }}
                  />
                  <label className="flabel" htmlFor="report-decision">{copy.decision}</label>
                  <textarea id="report-decision" className="textarea shape-ctrl" value={text} onChange={(event) => setText(event.target.value)} />
                  <p className="fhint">{copy.decisionHint}</p>
                  <label className="flabel" htmlFor="report-basis">{copy.legalBasis}</label>
                  <textarea id="report-basis" className="textarea shape-ctrl" value={basis} onChange={(event) => setBasis(event.target.value)} />
                  <p className="fhint">{copy.legalBasisHint}</p>
                  <div className="actions">
                    <button className="btn btn-ghost shape-ctrl" type="button" disabled={busy || text.trim().length === 0} onClick={() => { void decide(current, "review"); }}>{copy.markReview}</button>
                    <button className="btn btn-primary shape-ctrl" type="button" disabled={busy || text.trim().length === 0 || basis.trim().length === 0} onClick={() => { void decide(current, "closed"); }}>{copy.closeReport}</button>
                  </div>
                </>
              ) : current.decisionReason ? <p className="note shape-ctrl">{current.decisionReason}</p> : null}
              {error ? <p className="ferr" role="status">{error}</p> : null}
            </aside>
          ) : null}
        </div>
      )}
      {ops.reports.length === 0 ? <p className="later-note shape-ctrl">{copy.laterNote}</p> : null}
      {notice ? <p className="status-line" role="status">{notice}</p> : null}
    </>
  );
}

function TemplateRow({
  label,
  items,
  selected,
  onPick,
}: {
  label: string;
  items: { id: string; label: string; text: string }[];
  selected: string | null;
  onPick: (id: string, text: string) => void;
}) {
  return (
    <div className="templates" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          className={selected === item.id ? "shape-ctrl is-on" : "shape-ctrl"}
          type="button"
          onClick={() => onPick(item.id, item.text)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function Clock({ copy, tone, hours, goal }: { copy: OpsCopy; tone: "ok" | "soon" | "late"; hours: number; goal: number }) {
  const kind = tone === "late" ? "doi doi-late" : tone === "soon" ? "doi doi-wait" : "doi doi-ok";
  const icon = tone === "late" ? "alert" : tone === "soon" ? "clock" : "check";
  const word = tone === "late" ? copy.overdue : tone === "soon" ? copy.dueSoon : copy.onTrack;
  return (
    <span className="deadline">
      <Badge kind={kind} icon={icon}>{word}</Badge>
      <small>{tone === "late" ? copy.hoursOver(hours) : copy.hoursLeft(hours)} · {copy.goal(goal)}</small>
    </span>
  );
}

function note(copy: OpsCopy, caught: unknown) {
  const code = actionError(caught instanceof Error ? caught.message : "");
  if (code === "reason") return copy.reasonRequired;
  if (code === "basis") return copy.basisRequired;
  return copy.failed;
}
