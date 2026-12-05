import { useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { formatStamp } from "@/lib/admin/dates";
import { actionError, olderThan24h, type AdminOps, type ReviewReason, type ReviewRow } from "@/lib/admin/ops";
import { reasonLabel, reviewStatusLabel, type OpsCopy } from "@/lib/admin/ops-copy";
import { notifyModerationDecision } from "@/lib/reports/notify-client";
import { Icon } from "./icons";
import { Badge, EmptyState, FilterSelect, SearchField } from "./ops-ui";

const TEMPLATES = ["incomplete", "forbidden", "price", "defects"] as const;

export function ListingsPanel({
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
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("all");
  const [status, setStatus] = useState("open");
  const [selected, setSelected] = useState<string | null>(ops.reviews.find((row) => row.status === "open")?.id ?? null);
  const [reject, setReject] = useState("");
  const [basis, setBasis] = useState("");
  const [measure, setMeasure] = useState("rejected");
  const [error, setError] = useState<string | null>(null);
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ops.reviews.filter((row) => {
      if (reason !== "all" && row.reason !== reason) return false;
      if (status !== "all" && row.status !== status) return false;
      if (!needle) return true;
      return row.title.toLowerCase().includes(needle) || row.listingId.toLowerCase().includes(needle) || row.sellerName.toLowerCase().includes(needle);
    });
  }, [ops.reviews, query, reason, status]);
  const current = rows.find((row) => row.id === selected) ?? rows[0] ?? null;

  const decide = async (row: ReviewRow, decision: "approved" | "rejected", text: string) => {
    setError(null);
    try {
      await onRun("admin_decide_listing", {
        p_id: row.id,
        p_decision: decision,
        p_reason: text,
        p_legal_basis: decision === "rejected" ? basis.trim() : "",
        p_measure: decision === "rejected" ? measure : null,
      });
      setReject("");
      setBasis("");
      if (decision === "rejected") void notifyModerationDecision({ listing_id: row.listingId });
    } catch (caught) {
      setError(note(copy, caught));
    }
  };

  return (
    <>
      <div className="crumb">
        <div>
          <h1>{copy.listingsTitle}</h1>
          <p className="sub">{copy.listingsLead} · {copy.queueCount(ops.counts.inReview)}</p>
        </div>
      </div>
      {ops.reviews.length === 0 ? <EmptyState title={copy.listingsEmptyTitle} body={copy.listingsEmptyBody} /> : (
        <div className="queue">
          <div>
            <div className="tools">
              <SearchField label={copy.search} value={query} onChange={setQuery} placeholder={copy.listing} />
              <FilterSelect label={copy.reasonLabel} value={reason} onChange={setReason} options={[
                { value: "all", label: copy.everyReason },
                { value: "merchant", label: copy.reasonMerchant },
                { value: "new_customer", label: copy.reasonNew },
                { value: "reported", label: copy.reasonReported },
              ]} />
              <FilterSelect label={copy.statusLabel} value={status} onChange={setStatus} options={[
                { value: "open", label: copy.toReview },
                { value: "approved", label: copy.approved },
                { value: "rejected", label: copy.rejected },
                { value: "all", label: copy.filterAll },
              ]} />
            </div>
            {rows.length === 0 ? <EmptyState title={copy.noMatchesTitle} body={copy.noMatchesBody} /> : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>{copy.listing}</th>
                      <th>{copy.account}</th>
                      <th>{copy.reasonLabel}</th>
                      <th>{copy.country}</th>
                      <th>{copy.statusLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id} className={current?.id === row.id ? "is-on" : undefined}>
                        <td data-label={copy.listing}>
                          <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => setSelected(row.id)}>{row.title}</button>
                          <span className="mono">{formatStamp(row.openedAt, locale)}</span>
                        </td>
                        <td data-label={copy.account}>{row.sellerName}</td>
                        <td data-label={copy.reasonLabel}><Badge kind="badge-reason">{reasonLabel(copy, row.reason)}</Badge></td>
                        <td data-label={copy.country}>{row.country}</td>
                        <td data-label={copy.statusLabel}>
                          <Badge kind={row.status === "open" ? "badge-warn" : row.status === "approved" ? "badge-ok" : "badge-muted"}>
                            {reviewStatusLabel(copy, row.status)}
                          </Badge>
                          {row.status === "open" && olderThan24h(row.openedAt) ? <Badge kind="doi doi-late" icon="clock">{copy.over24}</Badge> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="fhint">{copy.whyNew}</p>
          </div>
          {current ? (
            <aside className="detail shape-card" aria-labelledby="review-title">
              <p className="klabel">{copy.review}</p>
              <h2 id="review-title">{current.title}</h2>
              <div className="meta">
                <Badge kind="badge-reason">{reasonLabel(copy, current.reason)}</Badge>
                <Badge kind={current.status === "open" ? "badge-warn" : "badge-muted"}>{reviewStatusLabel(copy, current.status)}</Badge>
                {current.status === "open" && olderThan24h(current.openedAt) ? <Badge kind="doi doi-late" icon="clock">{copy.over24}</Badge> : null}
              </div>
              <dl className="dl">
                <dt>{copy.whyHere}</dt>
                <dd>{why(copy, current.reason)}</dd>
                <dt>{copy.account}</dt>
                <dd>{current.sellerName}</dd>
                <dt>{copy.place}</dt>
                <dd>{current.city} · {current.country}</dd>
                <dt>{copy.price}</dt>
                <dd>{money(current.priceAmountMinor, current.priceCurrency, locale)}</dd>
                <dt>{copy.defects}</dt>
                <dd>{current.knownDefects ? `${copy.defectsYes} ${current.knownDefects}` : copy.defectsNo} {current.selfDisclosure ? copy.disclosureYes : copy.disclosureNo}</dd>
              </dl>
              {current.status === "open" ? (
                <>
                  <div className="actions">
                    <button className="btn btn-primary shape-ctrl" type="button" disabled={busy} onClick={() => { void decide(current, "approved", ""); }}>
                      <Icon name="check" /> {copy.approve}
                    </button>
                  </div>
                  <h3 className="flabel">{copy.reject}</h3>
                  <div className="templates" role="group" aria-label={copy.templates}>
                    {TEMPLATES.map((id) => (
                      <button key={id} className="shape-ctrl" type="button" onClick={() => setReject(template(copy, id))}>{templateLabel(copy, id)}</button>
                    ))}
                  </div>
                  <label className="flabel" htmlFor="reject-note">{copy.message}</label>
                  <textarea id="reject-note" className="textarea shape-ctrl" value={reject} onChange={(event) => setReject(event.target.value)} />
                  <p className="fhint">{copy.rejectHint}</p>
                  <label className="flabel" htmlFor="reject-basis">{copy.legalBasis}</label>
                  <textarea id="reject-basis" className="textarea shape-ctrl" value={basis} onChange={(event) => setBasis(event.target.value)} required />
                  <p className="fhint">{copy.legalBasisHint}</p>
                  <label className="flabel" htmlFor="reject-measure">{copy.measureLabel}</label>
                  <select id="reject-measure" className="select shape-ctrl" value={measure} onChange={(event) => setMeasure(event.target.value)}>
                    <option value="rejected">{copy.measureRejected}</option>
                    <option value="hidden">{copy.measureHidden}</option>
                    <option value="removed">{copy.measureRemoved}</option>
                  </select>
                  <div className="actions">
                    <button className="btn btn-danger shape-ctrl" type="button" disabled={busy || reject.trim().length === 0 || basis.trim().length === 0} onClick={() => { void decide(current, "rejected", reject.trim()); }}>
                      {copy.rejectSend}
                    </button>
                  </div>
                </>
              ) : current.decisionReason ? <p className="note shape-ctrl">{current.decisionReason}</p> : null}
              {error ? <p className="ferr" role="status">{error}</p> : null}
            </aside>
          ) : null}
        </div>
      )}
      {notice ? <p className="status-line" role="status">{notice}</p> : null}
    </>
  );
}

function why(copy: OpsCopy, reason: ReviewReason) {
  if (reason === "merchant") return copy.whyMerchant;
  if (reason === "new_customer") return copy.whyNew;
  return copy.whyReported;
}

function template(copy: OpsCopy, id: (typeof TEMPLATES)[number]) {
  if (id === "incomplete") return copy.templateIncompleteText;
  if (id === "forbidden") return copy.templateForbiddenText;
  if (id === "price") return copy.templatePriceText;
  return copy.templateDefectsText;
}

function templateLabel(copy: OpsCopy, id: (typeof TEMPLATES)[number]) {
  if (id === "incomplete") return copy.templateIncomplete;
  if (id === "forbidden") return copy.templateForbidden;
  if (id === "price") return copy.templatePrice;
  return copy.templateDefects;
}

function money(minor: number, currency: string, locale: Locale) {
  try {
    return new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", { style: "currency", currency }).format(minor / 100);
  } catch {
    return `${minor / 100} ${currency}`;
  }
}

function note(copy: OpsCopy, caught: unknown) {
  const code = actionError(caught instanceof Error ? caught.message : "");
  if (code === "reason") return copy.reasonRequired;
  if (code === "basis") return copy.basisRequired;
  return copy.failed;
}
