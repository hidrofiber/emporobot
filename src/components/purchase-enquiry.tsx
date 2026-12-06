"use client";

import { useId, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { trackEvent } from "@/lib/analytics/beacon";
import { enquiryCopy, unavailableLabel } from "@/lib/enquiries/copy";
import { localePath } from "@/lib/live-catalog";
import {
  commitPurchaseEnquiry,
  enquiryGate,
  enquiryInsert,
  enquiryIssues,
  validEnquiry,
  type EnquiryField,
  type EnquiryIssues,
} from "@/lib/enquiries/validate";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { PrivateSaleNotice } from "./private-sale-notice";
import { useAuth } from "./auth-provider";

function withQuery(locale: string, path: string) {
  const queryAt = path.indexOf("?");
  if (queryAt === -1) return localePath(locale, path);
  return `${localePath(locale, path.slice(0, queryAt))}${path.slice(queryAt)}`;
}

export function PurchaseEnquiry({
  locale,
  listingId,
  sellerId,
  privateSeller = false,
}: {
  locale: Locale;
  listingId: string;
  sellerId: string;
  privateSeller?: boolean;
}) {
  const auth = useAuth();
  const copy = enquiryCopy(locale);
  const gate = enquiryGate({
    enabled: auth.enabled,
    ready: auth.ready,
    userId: auth.userId,
    sellerId,
  });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(auth.name ?? "");
  const [email, setEmail] = useState(auth.email ?? "");
  const [message, setMessage] = useState("");
  const [ack, setAck] = useState(false);
  const [issues, setIssues] = useState<EnquiryIssues>({});
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");

  if (gate === "off") {
    return <p className="off-note">{unavailableLabel(locale)}</p>;
  }
  if (gate === "loading") {
    return <p className="price-hint">{locale === "de" ? "Konto wird geladen." : "Loading your account."}</p>;
  }
  if (gate === "own") {
    return (
      <p className="own-listing" role="status">
        {copy.own}
      </p>
    );
  }
  if (gate === "sign-in") {
    const next = `/angebot/?slug=${listingId}`;
    const href = withQuery(locale, `/anmelden/?next=${encodeURIComponent(next)}`);
    return (
      <p className="sign-in-note">
        {copy.signIn}{" "}
        <a href={href}>{copy.signInLink}</a>
      </p>
    );
  }
  if (saved) {
    return (
      <div className="buy-enquiry" role="status" aria-live="polite">
        <p className="status">{copy.success}</p>
        <a className="btn btn-primary shape-ctrl" href={withQuery(locale, "/konto/anfragen/")}>
          {copy.inbox}
        </a>
      </div>
    );
  }

  function clear(field: EnquiryField) {
    setIssues((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError("");
  }

  async function submit() {
    const draft = { name, email, message, ack };
    const nextIssues = enquiryIssues(draft);
    setIssues(nextIssues);
    const enquiry = validEnquiry(draft);
    const supabase = getSupabaseBrowserClient();
    if (!enquiry || !supabase || !auth.userId) return;
    const profile = await supabase.from("profiles").select("id").eq("id", auth.userId).maybeSingle();
    if (!profile.data) {
      window.location.assign(withQuery(locale, "/registrieren/"));
      return;
    }
    setPending(true);
    setFormError("");
    const result = await commitPurchaseEnquiry(
      async (row) => {
        const inserted = await supabase.from("purchase_requests").insert(row).select("id").single();
        if (inserted.error || !inserted.data?.id) {
          return { ok: false as const, message: inserted.error?.message ?? "rejected" };
        }
        return { ok: true as const, id: String(inserted.data.id) };
      },
      async (id) => {
        const endpoint = notifyEndpoint();
        const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
        if (!endpoint || !anon) return;
        const session = await supabase.auth.getSession();
        const jwt = session.data.session?.access_token ?? "";
        if (!jwt) return;
        await fetch(endpoint, {
          method: "POST",
          headers: {
            authorization: `Bearer ${jwt}`,
            apikey: anon,
            "content-type": "application/json",
          },
          body: JSON.stringify({ request_id: id }),
        });
      },
      enquiryInsert(listingId, auth.userId, enquiry),
    );
    setPending(false);
    if (!result.ok) {
      setFormError(
        result.reason === "rate_limited"
          ? copy.rate
          : result.reason === "account_blocked"
            ? copy.blocked
            : result.reason === "not_published" || result.reason === "own_listing"
              ? copy.closedListing
              : copy.failed,
      );
      return;
    }
    trackEvent("inquiry_submit", { path: `/${locale}/angebot/${listingId}/` });
    setSaved(true);
  }

  return (
    <div className="buy-enquiry" data-purchase-enquiry="">
      <p className="price-hint">{copy.mediator}</p>
      {open ? (
        <PurchaseEnquiryFields
          locale={locale}
          privateSeller={privateSeller}
          name={name}
          email={email}
          message={message}
          ack={ack}
          issues={issues}
          pending={pending}
          formError={formError}
          onName={(value) => {
            setName(value);
            clear("name");
          }}
          onEmail={(value) => {
            setEmail(value);
            clear("email");
          }}
          onMessage={(value) => {
            setMessage(value);
            clear("message");
          }}
          onAck={(value) => {
            setAck(value);
            clear("ack");
          }}
          onSubmit={() => void submit()}
        />
      ) : (
        <button type="button" className="btn btn-primary shape-ctrl" onClick={() => setOpen(true)}>
          {copy.send}
        </button>
      )}
    </div>
  );
}

export function PurchaseEnquiryFields({
  locale,
  privateSeller = false,
  name,
  email,
  message,
  ack,
  issues,
  pending = false,
  formError = "",
  onName,
  onEmail,
  onMessage,
  onAck,
  onSubmit,
}: {
  locale: Locale;
  privateSeller?: boolean;
  name: string;
  email: string;
  message: string;
  ack: boolean;
  issues: EnquiryIssues;
  pending?: boolean;
  formError?: string;
  onName?: (value: string) => void;
  onEmail?: (value: string) => void;
  onMessage?: (value: string) => void;
  onAck?: (value: boolean) => void;
  onSubmit?: () => void;
}) {
  const copy = enquiryCopy(locale);
  const nameId = useId();
  const emailId = useId();
  const messageId = useId();
  const nameErr = useId();
  const emailErr = useId();
  const messageErr = useId();
  const ackErr = useId();
  const formErr = useId();
  return (
    <form
      className="buy-form"
      data-enquiry-form=""
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <h2>{copy.title}</h2>
      {privateSeller ? <PrivateSaleNotice locale={locale} /> : null}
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
          onChange={(event) => onName?.(event.target.value)}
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
          onChange={(event) => onEmail?.(event.target.value)}
        />
        {issues.email ? (
          <p id={emailErr} className="ferr">
            {issues.email === "invalid" ? copy.emailInvalid : copy.emailMissing}
          </p>
        ) : null}
      </div>
      <div className="field">
        <label className="flabel" htmlFor={messageId}>
          {copy.message}
        </label>
        <textarea
          id={messageId}
          className="input textarea shape-ctrl"
          name="message"
          value={message}
          aria-invalid={issues.message ? true : undefined}
          aria-describedby={issues.message ? messageErr : undefined}
          onChange={(event) => onMessage?.(event.target.value)}
        />
        {issues.message ? (
          <p id={messageErr} className="ferr">
            {issues.message === "long" ? copy.messageLong : copy.messageMissing}
          </p>
        ) : null}
      </div>
      <label className="checkline">
        <input
          type="checkbox"
          checked={ack}
          aria-invalid={issues.ack ? true : undefined}
          aria-describedby={issues.ack ? ackErr : undefined}
          onChange={(event) => onAck?.(event.target.checked)}
        />
        <span>{copy.ack}</span>
      </label>
      {issues.ack ? (
        <p id={ackErr} className="ferr">
          {copy.ackError}
        </p>
      ) : null}
      {formError ? (
        <p id={formErr} className="ferr" role="alert">
          {formError}
        </p>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-primary shape-ctrl" type="submit" disabled={pending}>
          {copy.send}
        </button>
      </div>
    </form>
  );
}

function notifyEndpoint() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/functions/v1/notify-purchase-request`;
}
