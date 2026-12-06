"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { localePath } from "@/lib/live-catalog";
import {
  REPORT_CATEGORIES,
  reportArgs,
  reportCopy,
  reportIssues,
  reportReceived,
  validReport,
  type ReportIssues,
} from "@/lib/reports/validate";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { supabasePublicConfig } from "@/lib/supabase/config";
import { useAuth } from "./auth-provider";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

async function sendReportAck(reportId: string) {
  const config = supabasePublicConfig();
  const supabase = getSupabaseBrowserClient();
  if (!config || !supabase) return;
  const session = await supabase.auth.getSession();
  const jwt = session.data.session?.access_token ?? "";
  if (!jwt) return;
  await fetch(`${config.url.replace(/\/$/, "")}/functions/v1/notify-content-report`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${jwt}`,
      apikey: config.anonKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({ report_id: reportId }),
  }).catch(() => undefined);
}

function withQuery(locale: string, path: string) {
  const queryAt = path.indexOf("?");
  if (queryAt === -1) return localePath(locale, path);
  return `${localePath(locale, path.slice(0, queryAt))}${path.slice(queryAt)}`;
}

export function ReportListing({ locale, listingId }: { locale: Locale; listingId: string }) {
  const auth = useAuth();
  const copy = reportCopy(locale);
  const [open, setOpen] = useState(false);
  const contact = withQuery(locale, "/kontakt/?betreff=dsa");
  if (!auth.enabled) {
    return (
      <div className="report-listing">
        <p className="off-note">{copy.unavailable}</p>
        <a className="report-contact" href={contact}>
          {copy.contact}
        </a>
      </div>
    );
  }
  return (
    <div className="report-listing">
      <button type="button" className="report-link" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {copy.open}
      </button>
      <a className="report-contact" href={contact}>
        {copy.contact}
      </a>
      {open ? (
        <ReportDialog
          locale={locale}
          listingId={listingId}
          signedIn={Boolean(auth.userId)}
          initialName={auth.name ?? ""}
          initialEmail={auth.email ?? ""}
          signInHref={withQuery(locale, `/anmelden/?next=${encodeURIComponent(`/angebot/?slug=${listingId}`)}`)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

export function ReportDialog({
  locale,
  listingId,
  signedIn,
  initialName,
  initialEmail,
  signInHref,
  onClose,
}: {
  locale: Locale;
  listingId: string;
  signedIn: boolean;
  initialName: string;
  initialEmail: string;
  signInHref: string;
  onClose: () => void;
}) {
  const copy = reportCopy(locale);
  const titleId = useId();
  const categoryId = useId();
  const statementId = useId();
  const nameId = useId();
  const emailId = useId();
  const categoryErr = useId();
  const statementErr = useId();
  const nameErr = useId();
  const emailErr = useId();
  const faithErr = useId();
  const formErr = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [category, setCategory] = useState("");
  const [statement, setStatement] = useState("");
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [goodFaith, setGoodFaith] = useState(false);
  const [issues, setIssues] = useState<ReportIssues>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const [reference, setReference] = useState("");

  useEffect(() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const nodes = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (nodes.length === 0) {
        event.preventDefault();
        return;
      }
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener.current?.focus();
    };
  }, [onClose]);

  function clear(field: keyof ReportIssues) {
    setIssues((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError("");
  }

  async function submit() {
    const draft = { category, statement, name, email, goodFaith };
    const nextIssues = reportIssues(draft);
    setIssues(nextIssues);
    const report = validReport(locale, draft);
    if (!report) return;
    if (!signedIn) {
      setFormError(copy.signIn);
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setFormError(copy.unavailable);
      return;
    }
    setPending(true);
    const result = await supabase.rpc("submit_content_report", reportArgs(listingId, report));
    setPending(false);
    if (result.error || typeof result.data !== "string" || !result.data) {
      setFormError(copy.failed);
      return;
    }
    setReference(result.data);
    void sendReportAck(result.data);
  }

  return (
    <div
      className="overlay account-layer report-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="dialog shape-card report-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-report-dialog=""
      >
        <div className="dialog-head">
          <div>
            <h2 id={titleId}>{copy.title}</h2>
            <p>{reference ? reportReceived(locale, reference) : copy.lead}</p>
          </div>
        </div>
        <div className="dialog-body">
          {reference ? (
            <div className="dialog-foot">
              <button type="button" className="btn btn-primary shape-ctrl" onClick={onClose}>
                {copy.close}
              </button>
            </div>
          ) : (
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              {!signedIn ? (
                <p className="sign-in-note">
                  {copy.signIn} <a href={signInHref}>{copy.signInLink}</a>
                </p>
              ) : null}
              <div className="field">
                <label className="flabel" htmlFor={categoryId}>
                  {copy.category}
                </label>
                <select
                  id={categoryId}
                  className="input shape-ctrl"
                  name="category"
                  value={category}
                  aria-invalid={issues.category ? true : undefined}
                  aria-describedby={issues.category ? categoryErr : undefined}
                  onChange={(event) => {
                    setCategory(event.target.value);
                    clear("category");
                  }}
                >
                  <option value="">{copy.choose}</option>
                  {REPORT_CATEGORIES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {locale === "de" ? item.de : item.en}
                    </option>
                  ))}
                </select>
                {issues.category ? (
                  <p id={categoryErr} className="ferr">
                    {copy.categoryMissing}
                  </p>
                ) : null}
              </div>
              <div className="field">
                <label className="flabel" htmlFor={statementId}>
                  {copy.statement}
                </label>
                <textarea
                  id={statementId}
                  className="input textarea shape-ctrl"
                  name="statement"
                  value={statement}
                  aria-invalid={issues.statement ? true : undefined}
                  aria-describedby={issues.statement ? statementErr : undefined}
                  onChange={(event) => {
                    setStatement(event.target.value);
                    clear("statement");
                  }}
                />
                {issues.statement ? (
                  <p id={statementErr} className="ferr">
                    {issues.statement === "long" ? copy.statementLong : copy.statementMissing}
                  </p>
                ) : null}
              </div>
              <div className="field">
                <label className="flabel" htmlFor={nameId}>
                  {copy.name}
                </label>
                <input
                  id={nameId}
                  className="input shape-ctrl"
                  name="name"
                  autoComplete="name"
                  value={name}
                  aria-invalid={issues.name ? true : undefined}
                  aria-describedby={issues.name ? nameErr : undefined}
                  onChange={(event) => {
                    setName(event.target.value);
                    clear("name");
                  }}
                />
                {issues.name ? (
                  <p id={nameErr} className="ferr">
                    {issues.name === "long" ? copy.nameLong : copy.nameMissing}
                  </p>
                ) : null}
              </div>
              <div className="field">
                <label className="flabel" htmlFor={emailId}>
                  {copy.email}
                </label>
                <input
                  id={emailId}
                  className="input shape-ctrl"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  aria-invalid={issues.email ? true : undefined}
                  aria-describedby={issues.email ? emailErr : undefined}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    clear("email");
                  }}
                />
                <p className="fhint">{copy.emailHint}</p>
                {issues.email ? (
                  <p id={emailErr} className="ferr">
                    {issues.email === "invalid" ? copy.emailInvalid : copy.emailMissing}
                  </p>
                ) : null}
              </div>
              <label className="checkline">
                <input
                  type="checkbox"
                  checked={goodFaith}
                  aria-invalid={issues.goodFaith ? true : undefined}
                  aria-describedby={issues.goodFaith ? faithErr : undefined}
                  onChange={(event) => {
                    setGoodFaith(event.target.checked);
                    clear("goodFaith");
                  }}
                />
                <span>{copy.goodFaith}</span>
              </label>
              {issues.goodFaith ? (
                <p id={faithErr} className="ferr">
                  {copy.faithMissing}
                </p>
              ) : null}
              {formError ? (
                <p id={formErr} className="ferr" role="alert">
                  {formError}
                </p>
              ) : null}
              <div className="dialog-foot">
                <button type="button" className="btn btn-ghost shape-ctrl" onClick={onClose}>
                  {copy.cancel}
                </button>
                <button type="submit" className="btn btn-primary shape-ctrl" disabled={pending}>
                  {copy.submit}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
