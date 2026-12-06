"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type Ref } from "react";
import type { Locale } from "@/i18n/routing";
import { EMPOROBOT_SUPPORT_EMAIL, contactSubjectMenuLabel } from "@/lib/contact";
import { publicCategoryOptions, publicReportCopy, publicReportIssues, validPublicReport, type PublicReportIssues } from "@/lib/reports/public-report";
import { supabasePublicConfig } from "@/lib/supabase/config";

export function ReportRateAlert({ locale, id }: { locale: Locale; id?: string }) {
  const copy = publicReportCopy(locale);
  return (
    <p id={id} className="parts-note" role="alert">
      {copy.rate} <a href={`mailto:${EMPOROBOT_SUPPORT_EMAIL}`}>{EMPOROBOT_SUPPORT_EMAIL}</a>.
    </p>
  );
}

export function PublicReportForm({
  locale,
  onSubject,
  formRef,
}: {
  locale: Locale;
  onSubject: (value: "general" | "dsa") => void;
  formRef?: Ref<HTMLFormElement>;
}) {
  const copy = publicReportCopy(locale);
  const subjectId = useId();
  const contentId = useId();
  const categoryId = useId();
  const statementId = useId();
  const nameId = useId();
  const emailId = useId();
  const contentErr = useId();
  const categoryErr = useId();
  const statementErr = useId();
  const nameErr = useId();
  const emailErr = useId();
  const faithErr = useId();
  const formErr = useId();
  const [contentRef, setContentRef] = useState("");
  const [category, setCategory] = useState("");
  const [statement, setStatement] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [goodFaith, setGoodFaith] = useState(false);
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [issues, setIssues] = useState<PublicReportIssues>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const [reference, setReference] = useState("");
  const [mailed, setMailed] = useState<boolean | null>(null);
  const doneStatusRef = useRef<HTMLParagraphElement>(null);
  const identityOptional = category === "child_sexual_abuse";

  useEffect(() => {
    if (!reference) return;
    doneStatusRef.current?.focus();
  }, [reference]);

  function clear(field: keyof PublicReportIssues) {
    setIssues((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError("");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = { contentRef, category, statement, name, email, goodFaith, companyWebsite };
    const nextIssues = publicReportIssues(draft);
    setIssues(nextIssues);
    const report = validPublicReport(locale, draft);
    if (!report) {
      if (companyWebsite.trim()) {
        setReference("received");
        setMailed(false);
      }
      return;
    }
    const config = supabasePublicConfig();
    if (!config) {
      setFormError(copy.unavailable);
      return;
    }
    setPending(true);
    setFormError("");
    try {
      const response = await fetch(`${config.url.replace(/\/$/, "")}/functions/v1/submit-public-report`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          apikey: config.anonKey,
        },
        body: JSON.stringify({
          content_ref: report.contentRef,
          category: report.category,
          statement: report.statement,
          name: report.name,
          email: report.email,
          good_faith: true,
          locale: report.locale,
          company_website: companyWebsite,
        }),
      });
      const body = (await response.json().catch(() => null)) as { accepted?: boolean; reference?: string; mailed?: boolean; error?: string } | null;
      if (response.status === 429 || body?.error === "rate_limited") {
        setFormError("rate");
        return;
      }
      if (!response.ok || !body?.accepted || !body.reference) {
        setFormError(copy.failed);
        return;
      }
      setReference(body.reference);
      setMailed(body.mailed === true);
    } catch {
      setFormError(copy.failed);
    } finally {
      setPending(false);
    }
  }

  if (reference) {
    return (
      <form ref={formRef} className="contact-card form-card shape-card min-w-0 w-full max-w-full" data-dsa-form="done" aria-describedby={formErr}>
        <h1 className="form-title">{copy.title}</h1>
        <p ref={doneStatusRef} id={formErr} className="note" role="status" tabIndex={-1}>
          {copy.received}{" "}
          {reference === "received" ? null : (
            <>
              {copy.referenceLead}
              <code>{reference}</code>
              {". "}
            </>
          )}
          {mailed ? copy.mailed : reference === "received" ? "" : copy.mailFailed}
        </p>
      </form>
    );
  }

  return (
    <form ref={formRef} className="contact-card form-card shape-card min-w-0 w-full max-w-full" data-dsa-form="open" noValidate onSubmit={(event) => void onSubmit(event)}>
      <h1 className="form-title">{copy.title}</h1>
      <p className="form-lead">{copy.lead}</p>
      <label className="fld min-w-0" htmlFor={subjectId}>
        <span>{locale === "de" ? "Betreff" : "Subject"}</span>
        <select
          id={subjectId}
          name="subject"
          className="input shape-ctrl w-full min-w-0 max-w-full"
          value="dsa"
          onChange={(event) => onSubject(event.target.value === "dsa" ? "dsa" : "general")}
        >
          <option value="general">{contactSubjectMenuLabel(locale, "general")}</option>
          <option value="dsa">{contactSubjectMenuLabel(locale, "dsa")}</option>
        </select>
      </label>
      <label className="fld" htmlFor={contentId}>
        <span>{copy.contentRef}, {copy.required}</span>
        <input
          id={contentId}
          className="input shape-ctrl w-full min-w-0 max-w-full"
          name="content_ref"
          type="text"
          value={contentRef}
          maxLength={500}
          aria-invalid={issues.contentRef ? true : undefined}
          aria-describedby={issues.contentRef ? contentErr : undefined}
          onChange={(event) => {
            setContentRef(event.target.value);
            clear("contentRef");
          }}
        />
        <small className="fld-hint">{copy.contentHint}</small>
        {issues.contentRef ? (
          <p id={contentErr} className="parts-note" role="status">
            {issues.contentRef === "long" ? copy.contentLong : copy.contentMissing}
          </p>
        ) : null}
      </label>
      <label className="fld min-w-0" htmlFor={categoryId}>
        <span>{copy.category}, {copy.required}</span>
        <select
          id={categoryId}
          className="input shape-ctrl w-full min-w-0 max-w-full"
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
          {publicCategoryOptions().map((item) => (
            <option key={item.id} value={item.id}>
              {locale === "de" ? item.de : item.en}
            </option>
          ))}
        </select>
        {issues.category ? (
          <p id={categoryErr} className="parts-note" role="status">
            {copy.categoryMissing}
          </p>
        ) : null}
      </label>
      <label className="fld" htmlFor={statementId}>
        <span>{copy.statement}, {copy.required}</span>
        <textarea
          id={statementId}
          className="input textarea shape-ctrl w-full min-w-0 max-w-full"
          name="statement"
          value={statement}
          maxLength={4000}
          rows={6}
          aria-invalid={issues.statement ? true : undefined}
          aria-describedby={issues.statement ? statementErr : undefined}
          onChange={(event) => {
            setStatement(event.target.value);
            clear("statement");
          }}
        />
        <small className="fld-hint">{copy.statementHint}</small>
        {issues.statement ? (
          <p id={statementErr} className="parts-note" role="status">
            {issues.statement === "long" ? copy.statementLong : copy.statementMissing}
          </p>
        ) : null}
      </label>
      <label className="fld" htmlFor={nameId}>
        <span>{copy.name}, {identityOptional ? copy.optional : copy.required}</span>
        <input
          id={nameId}
          className="input shape-ctrl w-full min-w-0 max-w-full"
          name="name"
          type="text"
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
          <p id={nameErr} className="parts-note" role="status">
            {issues.name === "long" ? copy.nameLong : copy.nameMissing}
          </p>
        ) : null}
      </label>
      <label className="fld" htmlFor={emailId}>
        <span>{copy.email}, {identityOptional ? copy.optional : copy.required}</span>
        <input
          id={emailId}
          className="input shape-ctrl w-full min-w-0 max-w-full"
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
        <small className="fld-hint">{copy.identityHint}</small>
        {issues.email ? (
          <p id={emailErr} className="parts-note" role="status">
            {issues.email === "invalid" ? copy.emailInvalid : copy.emailMissing}
          </p>
        ) : null}
      </label>
      <label className="checkline">
        <input
          type="checkbox"
          name="good_faith"
          checked={goodFaith}
          aria-invalid={issues.goodFaith ? true : undefined}
          aria-describedby={issues.goodFaith ? faithErr : undefined}
          onChange={(event) => {
            setGoodFaith(event.target.checked);
            clear("goodFaith");
          }}
        />
        <span>{copy.goodFaith} ({copy.required})</span>
      </label>
      {issues.goodFaith ? (
        <p id={faithErr} className="parts-note" role="status">
          {copy.faithMissing}
        </p>
      ) : null}
      <div className="hp-field" aria-hidden="true">
        <label htmlFor="company-website">Website</label>
        <input
          id="company-website"
          name="company_website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={companyWebsite}
          onChange={(event) => setCompanyWebsite(event.target.value)}
        />
      </div>
      {formError === "rate" ? (
        <ReportRateAlert locale={locale} id={formErr} />
      ) : formError ? (
        <p id={formErr} className="parts-note" role="alert">
          {formError}
        </p>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-primary shape-ctrl" type="submit" disabled={pending}>
          {copy.submit}
        </button>
      </div>
      <p className="break-words text-sm text-ink-secondary">
        {copy.mailtoLead}
        <a href={`mailto:${EMPOROBOT_SUPPORT_EMAIL}`}>{EMPOROBOT_SUPPORT_EMAIL}</a>.
      </p>
    </form>
  );
}
