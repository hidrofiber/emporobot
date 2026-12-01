import { useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import { formatStamp } from "@/lib/admin/dates";
import { actionError, type AdminOps, type DoiState, type PendingAction } from "@/lib/admin/ops";
import { doiLabel, type OpsCopy } from "@/lib/admin/ops-copy";
import { Icon } from "./icons";
import { Badge, EmptyState, FilterSelect, PendingCard, ReasonDialog, SearchField, useClock } from "./ops-ui";

export function WaitlistPanel({
  copy,
  locale,
  ops,
  userId,
  busy,
  notice,
  onRun,
}: {
  copy: OpsCopy;
  locale: Locale;
  ops: AdminOps;
  userId: string | null;
  busy: boolean;
  notice: string | null;
  onRun: (fn: string, args: Record<string, unknown>) => Promise<unknown>;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [language, setLanguage] = useState("all");
  const [dialog, setDialog] = useState<"delete" | "export" | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const now = useClock();
  const pending = ops.pending.find((row) => row.actorId === userId && row.action === "waitlist.export") ?? null;
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ops.signups.filter((row) => {
      if (status !== "all" && row.doiState !== status) return false;
      if (language !== "all" && row.locale !== language) return false;
      if (!needle) return true;
      return row.email.toLowerCase().includes(needle) || row.id.toLowerCase().includes(needle);
    });
  }, [language, ops.signups, query, status]);

  const close = () => {
    setDialog(null);
    setReason("");
    setError(null);
    setTarget(null);
  };

  const run = async (fn: string, args: Record<string, unknown>) => {
    setError(null);
    try {
      const result = await onRun(fn, args);
      close();
      return result;
    } catch (caught) {
      setError(message(copy, caught));
      return null;
    }
  };

  return (
    <>
      <div className="crumb">
        <div>
          <h1>{copy.waitlistTitle}</h1>
          <p className="sub">{ops.signups.length === 0 ? copy.doiHint : copy.waitlistLead(ops.signups.length, ops.counts.waitlistDe, ops.counts.waitlistEn)}</p>
        </div>
      </div>
      {pending ? (
        <PendingCard
          copy={copy}
          title={copy.pendingExportTitle}
          body={copy.pendingExportBody}
          when={formatStamp(pending.confirmAfter, locale)}
          ready={now > 0 && Date.parse(pending.confirmAfter) <= now}
          busy={busy}
          onConfirm={() => {
            void confirmExport(copy, locale, ops, pending, onRun, setError);
          }}
          onWithdraw={() => {
            void run("admin_withdraw_confirmation", { p_id: pending.id });
          }}
        />
      ) : null}
      {ops.signups.length === 0 ? (
        <EmptyState title={copy.waitlistEmptyTitle} body={copy.waitlistEmptyBody} />
      ) : (
        <>
          <div className="tools">
            <SearchField label={copy.search} value={query} onChange={setQuery} placeholder={copy.email} />
            <FilterSelect label={copy.statusLabel} value={status} onChange={setStatus} options={[
              { value: "all", label: copy.everyStatus },
              { value: "confirmed", label: copy.confirmed },
              { value: "pending", label: copy.pending },
              { value: "expired", label: copy.expired },
            ]} />
            <FilterSelect label={copy.languageLabel} value={language} onChange={setLanguage} options={[
              { value: "all", label: copy.everyLanguage },
              { value: "de", label: "DE" },
              { value: "en", label: "EN" },
            ]} />
            <button className="btn btn-solid shape-ctrl" type="button" onClick={() => setDialog("export")}><Icon name="download" /> {copy.exportCsv}</button>
          </div>
          <p className="fhint">{copy.doiHint}</p>
          {rows.length === 0 ? <EmptyState title={copy.noMatchesTitle} body={copy.noMatchesBody} /> : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{copy.entry}</th>
                    <th>{copy.email}</th>
                    <th>{copy.statusLabel}</th>
                    <th>{copy.source}</th>
                    <th className="when">{copy.consent}</th>
                    <th className="when">{copy.confirmedAt}</th>
                    <th>{copy.language}</th>
                    <th><span className="sr-only">{copy.deleteEntry}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td data-label={copy.entry} className="mono">{row.id.slice(0, 8)}</td>
                      <td data-label={copy.email}>{row.email}</td>
                      <td data-label={copy.statusLabel}><Doi copy={copy} state={row.doiState} /></td>
                      <td data-label={copy.source}>{row.source ?? copy.noSource}</td>
                      <td className="when" data-label={copy.consent}>{row.consentAt ? formatStamp(row.consentAt, locale) : copy.noSource}</td>
                      <td className="when" data-label={copy.confirmedAt}>{row.confirmedAt ? formatStamp(row.confirmedAt, locale) : copy.noSource}</td>
                      <td data-label={copy.language}>{row.locale.toUpperCase()}</td>
                      <td data-label={copy.deleteEntry}>
                        <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => { setTarget(row.id); setDialog("delete"); }}>{copy.deleteEntry}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {notice ? <p className="status-line" role="status">{notice}</p> : null}
      {dialog === "delete" && target ? (
        <ReasonDialog
          copy={copy}
          title={copy.deleteWaitlistTitle}
          body={copy.deleteWaitlistBody}
          reason={reason}
          onReason={setReason}
          confirmLabel={copy.confirmDelete}
          danger
          busy={busy}
          error={error}
          onCancel={close}
          onConfirm={() => {
            void run("admin_delete_waitlist", { p_id: target, p_reason: reason.trim() });
          }}
        />
      ) : null}
      {dialog === "export" ? (
        <ReasonDialog
          copy={copy}
          title={copy.exportTitle}
          body={copy.exportBody}
          reason={reason}
          onReason={setReason}
          confirmLabel={copy.requestExport}
          busy={busy}
          error={error}
          onCancel={close}
          onConfirm={() => {
            void run("admin_request_confirmation", { p_action: "waitlist.export", p_target_id: "", p_reason: reason.trim() });
          }}
        />
      ) : null}
    </>
  );
}

function Doi({ copy, state }: { copy: OpsCopy; state: DoiState }) {
  const icon = state === "confirmed" ? "check" : state === "expired" ? "alert" : "clock";
  const kind = state === "confirmed" ? "doi doi-ok" : state === "expired" ? "doi doi-late" : "doi doi-wait";
  return <Badge kind={kind} icon={icon}>{doiLabel(copy, state)}</Badge>;
}

async function confirmExport(
  copy: OpsCopy,
  locale: Locale,
  ops: AdminOps,
  pending: PendingAction,
  onRun: (fn: string, args: Record<string, unknown>) => Promise<unknown>,
  setError: (value: string | null) => void,
) {
  try {
    await onRun("admin_confirm_action", { p_id: pending.id });
    const csv = toCsv(
      ["id", "email", "locale", "doi_state", "source", "consent_at", "confirmed_at", "created_at"],
      ops.signups.map((row) => [
        row.id,
        row.email,
        row.locale,
        row.doiState,
        row.source ?? "",
        row.consentAt ?? "",
        row.confirmedAt ?? "",
        row.createdAt,
      ]),
    );
    downloadCsv(`waitlist-${locale}.csv`, csv);
  } catch (caught) {
    setError(message(copy, caught));
  }
}

function message(copy: OpsCopy, caught: unknown) {
  const code = actionError(caught instanceof Error ? caught.message : "");
  if (code === "early") return copy.tooEarly;
  if (code === "reason") return copy.reasonRequired;
  if (code === "pending") return copy.alreadyPending;
  return copy.failed;
}
