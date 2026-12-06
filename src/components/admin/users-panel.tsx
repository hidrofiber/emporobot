import { useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import { formatDay, formatStamp } from "@/lib/admin/dates";
import { actionError, ROLE_CATALOG, type AccountRow, type AdminOps, type PendingAction } from "@/lib/admin/ops";
import { accountStatusLabel, pendingTitle, roleLabel, type OpsCopy } from "@/lib/admin/ops-copy";
import { notifyModerationDecision } from "@/lib/reports/notify-client";
import { Badge, EmptyState, FilterSelect, PendingCard, ReasonDialog, SearchField, useClock } from "./ops-ui";

type Dialog = "suspend" | "restrict" | "restore" | "verify" | "role" | "export" | "delete" | null;

export function UsersPanel({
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
  const [kind, setKind] = useState("all");
  const [selected, setSelected] = useState<string | null>(ops.accounts[0]?.id ?? null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reason, setReason] = useState("");
  const [basis, setBasis] = useState("");
  const [basedOnReport, setBasedOnReport] = useState(false);
  const [role, setRole] = useState<(typeof ROLE_CATALOG)[number]>("moderator");
  const [grant, setGrant] = useState(true);
  const [typed, setTyped] = useState("");
  const [ack, setAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useClock();
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ops.accounts.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      if (kind !== "all" && row.sellerType !== kind) return false;
      if (!needle) return true;
      return row.displayName.toLowerCase().includes(needle) || row.country.toLowerCase().includes(needle) || row.id.toLowerCase().includes(needle);
    });
  }, [kind, ops.accounts, query, status]);
  const current = rows.find((row) => row.id === selected) ?? rows[0] ?? null;
  const self = current?.id === userId;
  const pending = ops.pending.filter((row) => row.actorId === userId && row.targetId === current?.id);

  const close = () => {
    setDialog(null);
    setReason("");
    setBasis("");
    setBasedOnReport(false);
    setError(null);
    setTyped("");
    setAck(false);
  };

  const run = async (fn: string, args: Record<string, unknown>) => {
    setError(null);
    try {
      const result = await onRun(fn, args);
      close();
      return result;
    } catch (caught) {
      setError(note(copy, caught));
      return null;
    }
  };

  return (
    <>
      <div className="crumb">
        <div>
          <h1>{copy.usersTitle}</h1>
          <p className="sub">{ops.accounts.length === 0 ? copy.usersEmptyBody : copy.usersLead(rows.length, ops.accounts.length)}</p>
        </div>
      </div>
      {ops.accounts.length === 0 ? <EmptyState title={copy.usersEmptyTitle} body={copy.usersEmptyBody} /> : (
        <div className="split">
          <div>
            <div className="tools">
              <SearchField label={copy.search} value={query} onChange={setQuery} placeholder={copy.account} />
              <FilterSelect label={copy.statusLabel} value={status} onChange={setStatus} options={[
                { value: "all", label: copy.everyStatus },
                { value: "active", label: copy.active },
                { value: "restricted", label: copy.restricted },
                { value: "suspended", label: copy.suspended },
              ]} />
              <FilterSelect label={copy.typeLabel} value={kind} onChange={setKind} options={[
                { value: "all", label: copy.everyType },
                { value: "privat", label: copy.private },
                { value: "haendler", label: copy.dealer },
              ]} />
            </div>
            {rows.length === 0 ? <EmptyState title={copy.noMatchesTitle} body={copy.noMatchesBody} /> : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr><th>{copy.account}</th><th>{copy.typeLabel}</th><th>{copy.country}</th><th>{copy.statusLabel}</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id} className={current?.id === row.id ? "is-on" : undefined}>
                        <td data-label={copy.account}>
                          <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => setSelected(row.id)}>{row.displayName}</button>
                        </td>
                        <td data-label={copy.typeLabel}>{row.sellerType === "haendler" ? copy.dealer : copy.private}</td>
                        <td data-label={copy.country}>{row.country}</td>
                        <td data-label={copy.statusLabel}><Status copy={copy} row={row} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {current ? (
            <aside className="detail shape-card" aria-labelledby="account-title">
              {pending.map((row) => (
                <PendingCard
                  key={row.id}
                  copy={copy}
                  title={pendingTitle(copy, row.action)}
                  body={copy.pendingExportBody}
                  when={formatStamp(row.confirmAfter, locale)}
                  ready={now > 0 && Date.parse(row.confirmAfter) <= now}
                  busy={busy}
                  onConfirm={() => { void confirmPending(copy, locale, current, row, onRun, setError); }}
                  onWithdraw={() => { void run("admin_withdraw_confirmation", { p_id: row.id }); }}
                />
              ))}
              <p className="klabel">{copy.account}</p>
              <h2 id="account-title">{current.displayName}</h2>
              <div className="meta">
                <Status copy={copy} row={current} />
                <Badge kind="badge-muted">{current.sellerType === "haendler" ? copy.dealer : copy.private}</Badge>
                <Badge kind="badge-muted">{current.country} · {current.locale.toUpperCase()}</Badge>
                {current.sellerType === "haendler" ? (
                  <Badge kind={current.merchantVerifiedAt ? "badge-ok" : "badge-warn"}>
                    {current.merchantVerifiedAt ? copy.verified : copy.unverified}
                  </Badge>
                ) : null}
              </div>
              <dl className="dl">
                <dt>{copy.email}</dt><dd>{copy.noEmail}</dd>
                <dt>{copy.since}</dt><dd>{formatDay(current.createdAt.slice(0, 10), locale)}</dd>
                <dt>{copy.listingsCount}</dt><dd>{current.listings}</dd>
                <dt>{copy.requestsCount}</dt><dd>{current.requests}</dd>
                <dt>{copy.reportsCount}</dt><dd>{current.openReports === 0 ? copy.noneOpen : String(current.openReports)}</dd>
                <dt>{copy.roles}</dt><dd>{current.roles.length === 0 ? copy.noSource : current.roles.map((item) => roleLabel(copy, item)).join(", ")}</dd>
              </dl>
              {self ? <p className="note shape-ctrl">{copy.selfHint}</p> : null}
              <div className="actions">
                {current.status === "suspended" ? (
                  <button className="btn btn-ghost shape-ctrl" type="button" disabled={self} onClick={() => setDialog("restore")}>{copy.unsuspend}</button>
                ) : (
                  <button className="btn btn-ghost shape-ctrl" type="button" disabled={self} onClick={() => setDialog("suspend")}>{copy.suspend}</button>
                )}
                <button className="btn btn-ghost shape-ctrl" type="button" disabled={self || current.status === "restricted"} onClick={() => setDialog("restrict")}>{copy.restrict}</button>
                {current.sellerType === "haendler" ? (
                  <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => setDialog("verify")}>
                    {current.merchantVerifiedAt ? copy.unverifyDealer : copy.verifyDealer}
                  </button>
                ) : null}
                <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => setDialog("role")}>{copy.saveRole}</button>
                <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => setDialog("export")}>{copy.exportData}</button>
                <button className="btn btn-danger shape-ctrl" type="button" disabled={self} onClick={() => setDialog("delete")}>{copy.deleteAccount}</button>
              </div>
              {error && !dialog ? <p className="ferr" role="status">{error}</p> : null}
            </aside>
          ) : null}
        </div>
      )}
      {notice ? <p className="status-line" role="status">{notice}</p> : null}
      {dialog && current && dialog !== "delete" ? (
        <ReasonDialog
          copy={copy}
          title={dialogTitle(copy, dialog)}
          body={dialog === "export" ? copy.exportAccountBody : copy.reason}
          reason={reason}
          onReason={setReason}
          confirmLabel={dialog === "export" ? copy.requestExport : dialogTitle(copy, dialog)}
          busy={busy}
          error={error}
          confirmDisabled={(dialog === "suspend" || dialog === "restrict") && basis.trim().length === 0}
          onCancel={close}
          onConfirm={() => { void submit(copy, current, dialog, reason, basis, basedOnReport, role, grant, run); }}
        >
          {dialog === "suspend" || dialog === "restrict" ? (
            <>
              <label className="flabel" htmlFor="account-basis">{copy.legalBasis}</label>
              <textarea id="account-basis" className="textarea shape-ctrl" value={basis} required onChange={(event) => setBasis(event.target.value)} />
              <p className="fhint">{copy.legalBasisHint}</p>
              <label className="checkline">
                <input type="checkbox" checked={basedOnReport} onChange={(event) => setBasedOnReport(event.target.checked)} />
                <span>{copy.basedOnReport}</span>
              </label>
            </>
          ) : null}
          {dialog === "role" ? (
            <div className="tools">
              <FilterSelect label={copy.roles} value={role} onChange={(value) => setRole(value as (typeof ROLE_CATALOG)[number])} options={ROLE_CATALOG.map((item) => ({ value: item, label: roleLabel(copy, item) }))} />
              <FilterSelect label={copy.saveRole} value={grant ? "grant" : "revoke"} onChange={(value) => setGrant(value === "grant")} options={[
                { value: "grant", label: copy.grantRole },
                { value: "revoke", label: copy.revokeRole },
              ]} />
            </div>
          ) : null}
        </ReasonDialog>
      ) : null}
      {dialog === "delete" && current ? (
        <ReasonDialog
          copy={copy}
          title={copy.deleteTitle}
          body={copy.deleteBody}
          reason={reason}
          onReason={setReason}
          confirmLabel={copy.confirmDelete}
          danger
          busy={busy}
          error={error}
          onCancel={close}
          onConfirm={() => {
            if (typed.trim().toUpperCase() !== copy.deleteWord || !ack) {
              setError(copy.wordMismatch);
              return;
            }
            void run("admin_request_confirmation", { p_action: "profile.delete", p_target_id: current.id, p_reason: reason.trim() });
          }}
        >
          <ul className="consequences">
            {copy.deleteConsequences.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <label className="flabel" htmlFor="delete-word">{copy.typeDelete}</label>
          <input id="delete-word" className="input shape-ctrl confirm-box" value={typed} autoComplete="off" onChange={(event) => setTyped(event.target.value)} />
          <label className="checkline">
            <input type="checkbox" checked={ack} onChange={(event) => setAck(event.target.checked)} />
            <span>{copy.readConsequences}</span>
          </label>
        </ReasonDialog>
      ) : null}
    </>
  );
}

function Status({ copy, row }: { copy: OpsCopy; row: AccountRow }) {
  const kind = row.status === "suspended" ? "badge-danger" : row.status === "restricted" ? "badge-warn" : "badge-ok";
  return <Badge kind={kind}>{accountStatusLabel(copy, row.status)}</Badge>;
}

function dialogTitle(copy: OpsCopy, dialog: Exclude<Dialog, null | "delete">) {
  if (dialog === "suspend") return copy.suspend;
  if (dialog === "restrict") return copy.restrict;
  if (dialog === "restore") return copy.unsuspend;
  if (dialog === "verify") return copy.verifyDealer;
  if (dialog === "role") return copy.saveRole;
  return copy.exportAccountTitle;
}

async function submit(
  copy: OpsCopy,
  account: AccountRow,
  dialog: Exclude<Dialog, null | "delete">,
  reason: string,
  basis: string,
  basedOnReport: boolean,
  role: string,
  grant: boolean,
  run: (fn: string, args: Record<string, unknown>) => Promise<unknown>,
) {
  const clean = reason.trim();
  const ground = basis.trim();
  if (dialog === "suspend" || dialog === "restrict") {
    const status = dialog === "suspend" ? "suspended" : "restricted";
    const result = await run("admin_set_account_state", { p_user_id: account.id, p_status: status, p_reason: clean, p_legal_basis: ground, p_based_on_report: basedOnReport });
    if (result !== null) void notifyModerationDecision({ user_id: account.id });
    return result;
  }
  if (dialog === "restore") return run("admin_set_account_state", { p_user_id: account.id, p_status: "active", p_reason: clean });
  if (dialog === "verify") return run("admin_set_merchant_verification", { p_user_id: account.id, p_verified: !account.merchantVerifiedAt, p_reason: clean });
  if (dialog === "role") return run("admin_set_user_role", { p_user_id: account.id, p_role: role, p_enabled: grant, p_reason: clean });
  return run("admin_request_confirmation", { p_action: "profile.export", p_target_id: account.id, p_reason: clean });
}

async function confirmPending(
  copy: OpsCopy,
  locale: Locale,
  account: AccountRow,
  pending: PendingAction,
  onRun: (fn: string, args: Record<string, unknown>) => Promise<unknown>,
  setError: (value: string | null) => void,
) {
  try {
    await onRun("admin_confirm_action", { p_id: pending.id });
    if (pending.action === "profile.export") {
      downloadCsv(`account-${account.id.slice(0, 8)}.csv`, toCsv(
        ["id", "display_name", "seller_type", "country", "locale", "status", "roles", "created_at"],
        [[account.id, account.displayName, account.sellerType, account.country, account.locale, account.status, account.roles.join(" "), account.createdAt]],
      ));
    }
  } catch (caught) {
    setError(note(copy, caught));
  }
}

function note(copy: OpsCopy, caught: unknown) {
  const code = actionError(caught instanceof Error ? caught.message : "");
  if (code === "self") return copy.selfLockout;
  if (code === "last") return copy.lastOwner;
  if (code === "early") return copy.tooEarly;
  if (code === "reason") return copy.reasonRequired;
  if (code === "basis") return copy.basisRequired;
  if (code === "pending") return copy.alreadyPending;
  return copy.failed;
}
