import { useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { adminCopy } from "@/lib/admin/copy";
import { downloadCsv } from "@/lib/admin/csv";
import { berlinToday, formatStamp } from "@/lib/admin/dates";
import { resolveFailure, type ProtocolCopy } from "@/lib/admin/protocol-copy";
import {
  actorLabel,
  auditCsv,
  filterAudit,
  filterErrors,
  jsonText,
  uniqueSorted,
  type ActorRef,
  type AuditPeriod,
  type AuditRow,
  type ErrorLevel,
  type ErrorRow,
} from "@/lib/admin/protocol";
import { Icon } from "./icons";
import { Badge, EmptyState, FilterSelect, SearchField } from "./ops-ui";

export type ProtocolPane = "audit" | "errors";
type LoadStatus = "loading" | "ready" | "error";

export function ProtocolPanel({
  copy,
  locale,
  pane,
  onPane,
  audit,
  errors,
  auditStatus,
  errorStatus,
  actors,
  busy,
  notice,
  onResolve,
}: {
  copy: ProtocolCopy;
  locale: Locale;
  pane: ProtocolPane;
  onPane: (pane: ProtocolPane) => void;
  audit: AuditRow[];
  errors: ErrorRow[];
  auditStatus: LoadStatus;
  errorStatus: LoadStatus;
  actors: ActorRef[];
  busy: boolean;
  notice: string | null;
  onResolve: (id: string, resolved: boolean, note: string | null) => Promise<void>;
}) {
  return (
    <>
      <div className="crumb">
        <div>
          <h1>{copy.title}</h1>
          <p className="sub">{pane === "audit" ? copy.auditLead : copy.errorsLead}</p>
        </div>
        <div className="seg shape-ctrl" role="group" aria-label={copy.title}>
          <button type="button" className={pane === "audit" ? "is-on" : undefined} aria-pressed={pane === "audit"} onClick={() => onPane("audit")}>{copy.auditPane}</button>
          <button type="button" className={pane === "errors" ? "is-on" : undefined} aria-pressed={pane === "errors"} onClick={() => onPane("errors")}>{copy.errorsPane}</button>
        </div>
      </div>
      {notice ? <p className="status-line" role="status">{notice}</p> : null}
      {pane === "audit" ? (
        <AuditPane copy={copy} locale={locale} rows={audit} status={auditStatus} actors={actors} />
      ) : (
        <ErrorPane copy={copy} locale={locale} rows={errors} status={errorStatus} busy={busy} onResolve={onResolve} />
      )}
      <p className="page-note">{adminCopy(locale).pageNote}</p>
    </>
  );
}

function AuditPane({
  copy,
  locale,
  rows,
  status,
  actors,
}: {
  copy: ProtocolCopy;
  locale: Locale;
  rows: AuditRow[];
  status: LoadStatus;
  actors: ActorRef[];
}) {
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("all");
  const [target, setTarget] = useState("all");
  const [period, setPeriod] = useState<AuditPeriod>("30");
  const [selected, setSelected] = useState<string | null>(null);
  const today = berlinToday();
  const filtered = useMemo(
    () => filterAudit(rows, { query, action, target, period, today }, actors, {
      systemActor: copy.systemActor,
      unknownActor: copy.unknownActor,
      owner: copy.owner,
    }),
    [action, actors, copy.owner, copy.systemActor, copy.unknownActor, period, query, rows, target, today],
  );
  const current = filtered.find((row) => row.id === selected) ?? filtered[0] ?? null;

  if (status === "loading") return <p className="status-line" role="status">{copy.loading}</p>;
  if (status === "error") return <EmptyState title={copy.unreadTitle} body={copy.unreadBody} />;

  return (
    <>
      <p className="immutable"><Icon name="lock" /> {copy.immutable}</p>
      {rows.length === 0 ? <EmptyState title={copy.emptyAuditTitle} body={copy.emptyAuditBody} /> : (
        <div className="split">
          <div>
            <div className="tools">
              <SearchField label={copy.searchAudit} value={query} onChange={setQuery} placeholder={copy.searchAuditPlaceholder} />
              <FilterSelect label={copy.action} value={action} onChange={setAction} options={[{ value: "all", label: copy.everyAction }, ...uniqueSorted(rows.map((row) => row.action)).map((value) => ({ value, label: value }))]} />
              <FilterSelect label={copy.target} value={target} onChange={setTarget} options={[{ value: "all", label: copy.everyTarget }, ...uniqueSorted(rows.map((row) => row.targetTable)).map((value) => ({ value, label: value }))]} />
              <FilterSelect label={copy.time} value={period} onChange={(value) => setPeriod(value as AuditPeriod)} options={[
                { value: "7", label: copy.days7 },
                { value: "30", label: copy.days30 },
                { value: "90", label: copy.days90 },
                { value: "all", label: copy.everyPeriod },
              ]} />
              <button
                className="btn btn-solid shape-ctrl"
                type="button"
                disabled={filtered.length === 0}
                onClick={() => downloadCsv("audit.csv", auditCsv(filtered, actors, {
                  time: copy.time,
                  actor: copy.actor,
                  action: copy.action,
                  target: copy.target,
                  targetId: copy.targetId,
                  reason: copy.reason,
                  before: copy.before,
                  after: copy.after,
                  systemActor: copy.systemActor,
                  unknownActor: copy.unknownActor,
                  owner: copy.owner,
                }, (iso) => formatStamp(iso, locale)))}
              >
                <Icon name="download" /> {copy.exportCsv}
              </button>
            </div>
            {filtered.length === 0 ? <EmptyState title={copy.noMatchesTitle} body={copy.noMatchesBody} /> : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>{copy.time}</th>
                      <th>{copy.actor}</th>
                      <th>{copy.action}</th>
                      <th>{copy.target}</th>
                      <th>{copy.reason}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => (
                      <tr key={row.id} className={current?.id === row.id ? "is-on" : undefined}>
                        <td data-label={copy.time}>
                          <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => setSelected(row.id)}>{formatStamp(row.at, locale)}</button>
                        </td>
                        <td data-label={copy.actor}>{actorLabel(row.actorId, actors, copy.systemActor, copy.unknownActor, copy.owner)}</td>
                        <td data-label={copy.action} className="mono">{row.action}</td>
                        <td data-label={copy.target}>{row.targetTable}{row.targetId ? <span className="mono">{row.targetId}</span> : null}</td>
                        <td data-label={copy.reason}>{row.reason ?? copy.none}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {current ? <AuditDetail copy={copy} locale={locale} row={current} actors={actors} /> : null}
        </div>
      )}
    </>
  );
}

function AuditDetail({ copy, locale, row, actors }: { copy: ProtocolCopy; locale: Locale; row: AuditRow; actors: ActorRef[] }) {
  const before = jsonText(row.before);
  const after = jsonText(row.after);
  return (
    <aside className="detail shape-card">
      <p className="klabel">{copy.detail}</p>
      <h2>{row.action}</h2>
      <dl className="dl">
        <dt>{copy.time}</dt>
        <dd>{formatStamp(row.at, locale)}</dd>
        <dt>{copy.actor}</dt>
        <dd>{actorLabel(row.actorId, actors, copy.systemActor, copy.unknownActor, copy.owner)}</dd>
        <dt>{copy.action}</dt>
        <dd className="mono">{row.action}</dd>
        <dt>{copy.target}</dt>
        <dd>{row.targetTable}</dd>
        <dt>{copy.targetId}</dt>
        <dd className="mono">{row.targetId ?? copy.none}</dd>
        <dt>{copy.reason}</dt>
        <dd>{row.reason ?? copy.none}</dd>
        <dt>{copy.before}</dt>
        <dd>{before ? <pre className="json-block">{before}</pre> : copy.none}</dd>
        <dt>{copy.after}</dt>
        <dd>{after ? <pre className="json-block">{after}</pre> : copy.none}</dd>
      </dl>
      <p className="immutable"><Icon name="lock" /> {copy.immutable}</p>
    </aside>
  );
}

function ErrorPane({
  copy,
  locale,
  rows,
  status,
  busy,
  onResolve,
}: {
  copy: ProtocolCopy;
  locale: Locale;
  rows: ErrorRow[];
  status: LoadStatus;
  busy: boolean;
  onResolve: (id: string, resolved: boolean, note: string | null) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("all");
  const [level, setLevel] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ id: string; note: string } | null>(null);
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null);
  const filtered = useMemo(
    () => filterErrors(rows, { query, status: state as "all" | "open" | "resolved", level: level as "all" | ErrorLevel }),
    [level, query, rows, state],
  );
  const current = filtered.find((row) => row.id === selected) ?? filtered[0] ?? null;
  const note = draft && current && draft.id === current.id ? draft.note : "";
  const error = failure && current && failure.id === current.id ? failure.text : null;

  if (status === "loading") return <p className="status-line" role="status">{copy.loading}</p>;
  if (status === "error") return <EmptyState title={copy.unreadTitle} body={copy.unreadBody} />;

  const choose = (id: string) => {
    setSelected(id);
  };

  const run = async (resolved: boolean) => {
    if (!current) return;
    setFailure(null);
    try {
      await onResolve(current.id, resolved, note.trim() ? note.trim() : null);
      setDraft(null);
    } catch (caught) {
      setFailure({ id: current.id, text: resolveFailure(caught instanceof Error ? caught.message : "", copy) });
    }
  };

  return rows.length === 0 ? <EmptyState title={copy.emptyErrorsTitle} body={copy.emptyErrorsBody} /> : (
    <div className="split">
      <div>
        <div className="tools">
          <SearchField label={copy.searchErrors} value={query} onChange={setQuery} placeholder={copy.searchErrorsPlaceholder} />
          <FilterSelect label={copy.status} value={state} onChange={setState} options={[
            { value: "all", label: copy.everyStatus },
            { value: "open", label: copy.open },
            { value: "resolved", label: copy.resolved },
          ]} />
          <FilterSelect label={copy.severity} value={level} onChange={setLevel} options={[
            { value: "all", label: copy.everyLevel },
            { value: "warn", label: copy.level.warn },
            { value: "error", label: copy.level.error },
            { value: "fatal", label: copy.level.fatal },
          ]} />
        </div>
        {filtered.length === 0 ? <EmptyState title={copy.noMatchesTitle} body={copy.noMatchesBody} /> : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{copy.status}</th>
                  <th>{copy.severity}</th>
                  <th>{copy.route}</th>
                  <th>{copy.message}</th>
                  <th>{copy.hits}</th>
                  <th>{copy.firstSeen}</th>
                  <th>{copy.lastSeen}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className={current?.id === row.id ? "is-on" : undefined}>
                    <td data-label={copy.status}><StatusBadge copy={copy} open={row.resolvedAt == null} /></td>
                    <td data-label={copy.severity}><LevelBadge copy={copy} level={row.level} /></td>
                    <td data-label={copy.route} className="mono">{row.path ?? copy.none}</td>
                    <td data-label={copy.message}>
                      <button className="btn btn-ghost shape-ctrl clip" type="button" onClick={() => choose(row.id)}>{row.message}</button>
                      <span className="mono">{row.fingerprint}</span>
                    </td>
                    <td data-label={copy.hits}>{row.count}</td>
                    <td data-label={copy.firstSeen}>{formatStamp(row.at, locale)}</td>
                    <td data-label={copy.lastSeen}>{formatStamp(row.lastSeenAt, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {current ? (
        <aside className="detail shape-card">
          <p className="klabel">{copy.detail}</p>
          <h2>{current.message}</h2>
          <div className="meta">
            <StatusBadge copy={copy} open={current.resolvedAt == null} />
            <LevelBadge copy={copy} level={current.level} />
          </div>
          <dl className="dl">
            <dt>{copy.route}</dt>
            <dd className="mono">{current.path ?? copy.none}</dd>
            <dt>{copy.fingerprint}</dt>
            <dd className="mono">{current.fingerprint}</dd>
            <dt>{copy.hits}</dt>
            <dd>{current.count}</dd>
            <dt>{copy.firstSeen}</dt>
            <dd>{formatStamp(current.at, locale)}</dd>
            <dt>{copy.lastSeen}</dt>
            <dd>{formatStamp(current.lastSeenAt, locale)}</dd>
            <dt>{copy.source}</dt>
            <dd>{sourceName(copy, current.source)}</dd>
            <dt>{copy.code}</dt>
            <dd>{current.code ?? copy.none}</dd>
            <dt>{copy.release}</dt>
            <dd>{current.release ?? copy.none}</dd>
            <dt>{copy.note}</dt>
            <dd>{current.resolvedNote ?? copy.none}</dd>
            {current.resolvedAt ? (
              <>
                <dt>{copy.resolved}</dt>
                <dd>{formatStamp(current.resolvedAt, locale)}</dd>
              </>
            ) : null}
          </dl>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run(current.resolvedAt == null);
            }}
          >
            <label className="flabel" htmlFor={`resolve-${current.id}`}>{copy.noteLabel}</label>
            <textarea id={`resolve-${current.id}`} className="textarea shape-ctrl" value={note} maxLength={500} onChange={(event) => setDraft({ id: current.id, note: event.target.value })} />
            <p className="fhint">{copy.noteHint}</p>
            {error ? <p className="ferr" role="status">{error}</p> : null}
            <div className="actions">
              <button className="btn btn-solid shape-ctrl" type="submit" disabled={busy}>
                <Icon name={current.resolvedAt ? "clock" : "check"} /> {current.resolvedAt ? copy.reopen : copy.resolve}
              </button>
            </div>
          </form>
        </aside>
      ) : null}
    </div>
  );
}

function sourceName(copy: ProtocolCopy, source: string) {
  if (source === "web" || source === "edge" || source === "db") return copy.sourceLabel[source];
  return source;
}

function StatusBadge({ copy, open }: { copy: ProtocolCopy; open: boolean }) {
  return open ? <Badge kind="badge-warn" icon="clock">{copy.open}</Badge> : <Badge kind="badge-ok" icon="check">{copy.resolved}</Badge>;
}

function LevelBadge({ copy, level }: { copy: ProtocolCopy; level: ErrorLevel }) {
  const kind = level === "warn" ? "badge-warn" : "badge-danger";
  return <Badge kind={kind} icon="alert">{copy.level[level]}</Badge>;
}
