"use client";

import { useEffect, useId, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { enquiryCopy, statusLabel, type EnquiryStatus } from "@/lib/enquiries/copy";
import { formatEnquiryTime, listingHref, splitInbox, type InboxItem } from "@/lib/enquiries/inbox";
import { localePath } from "@/lib/live-catalog";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

const STATUSES: EnquiryStatus[] = ["open", "replied", "closed"];

export function EnquiryInbox({ locale }: { locale: Locale }) {
  const copy = enquiryCopy(locale);
  const [tab, setTab] = useState<"incoming" | "outgoing">("incoming");
  const [rows, setRows] = useState<InboxItem[] | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let cancel = false;
    void supabase.rpc("purchase_request_inbox").then(({ data, error }) => {
      if (cancel) return;
      if (error) {
        setNotice(copy.loadFailed);
        setRows([]);
        return;
      }
      const split = splitInbox(Array.isArray(data) ? data : []);
      setRows([...split.incoming, ...split.outgoing]);
    });
    return () => {
      cancel = true;
    };
  }, [copy.loadFailed]);

  async function changeStatus(item: InboxItem, status: EnquiryStatus) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || item.direction !== "incoming" || item.status === status) return;
    setBusy(true);
    const { error } = await supabase.from("purchase_requests").update({ status }).eq("id", item.id);
    setBusy(false);
    if (error) {
      setNotice(copy.updateFailed);
      return;
    }
    setRows((current) => current?.map((row) => (row.id === item.id ? { ...row, status } : row)) ?? current);
    setNotice(copy.updated);
  }

  if (rows == null) {
    return (
      <p className="price-hint" role="status">
        {copy.loading}
      </p>
    );
  }

  const split = {
    incoming: rows.filter((row) => row.direction === "incoming"),
    outgoing: rows.filter((row) => row.direction === "outgoing"),
  };

  return (
    <div className="enquiry-inbox" data-enquiry-inbox="">
      <p className="price-hint">{copy.mediator}</p>
      {notice ? (
        <p className="status" role="status" aria-live="polite">
          {notice}
        </p>
      ) : null}
      <EnquiryInboxView
        locale={locale}
        tab={tab}
        incoming={split.incoming}
        outgoing={split.outgoing}
        busy={busy}
        onTab={setTab}
        onStatus={(item, status) => void changeStatus(item, status)}
      />
    </div>
  );
}

export function EnquiryInboxView({
  locale,
  tab,
  incoming,
  outgoing,
  busy = false,
  onTab,
  onStatus,
}: {
  locale: Locale;
  tab: "incoming" | "outgoing";
  incoming: readonly InboxItem[];
  outgoing: readonly InboxItem[];
  busy?: boolean;
  onTab?: (tab: "incoming" | "outgoing") => void;
  onStatus?: (item: InboxItem, status: EnquiryStatus) => void;
}) {
  const copy = enquiryCopy(locale);
  const incomingId = useId();
  const outgoingId = useId();
  const items = tab === "incoming" ? incoming : outgoing;
  const panelId = tab === "incoming" ? incomingId : outgoingId;
  return (
    <>
      <div className="enquiry-tabs" role="tablist" aria-label={locale === "de" ? "Kaufanfragen" : "Purchase enquiries"}>
        <button
          type="button"
          role="tab"
          id="enquiry-tab-incoming"
          aria-selected={tab === "incoming"}
          aria-controls={incomingId}
          onClick={() => onTab?.("incoming")}
        >
          {copy.incoming}
          <span className="count">{incoming.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="enquiry-tab-outgoing"
          aria-selected={tab === "outgoing"}
          aria-controls={outgoingId}
          onClick={() => onTab?.("outgoing")}
        >
          {copy.outgoing}
          <span className="count">{outgoing.length}</span>
        </button>
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tab === "incoming" ? "enquiry-tab-incoming" : "enquiry-tab-outgoing"}>
        {items.length === 0 ? (
          <div className="empty shape-card">
            <h2>{tab === "incoming" ? copy.incomingEmpty : copy.outgoingEmpty}</h2>
          </div>
        ) : (
          <div className="list">
            {items.map((item) => (
              <EnquiryCard key={item.id} locale={locale} item={item} busy={busy} onStatus={onStatus} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function EnquiryCard({
  locale,
  item,
  busy,
  onStatus,
}: {
  locale: Locale;
  item: InboxItem;
  busy: boolean;
  onStatus?: (item: InboxItem, status: EnquiryStatus) => void;
}) {
  const copy = enquiryCopy(locale);
  const statusId = useId();
  const href = listingHref(item.listingId);
  const title = item.listingTitle || copy.listing;
  const link = href ? `${localePath(locale, "/angebot/")}${href.slice(href.indexOf("?"))}` : null;
  return (
    <article className="enquiry-card shape-card">
      <h3>{link ? <a href={link}>{title}</a> : title}</h3>
      <div className="meta">
        <StatusBadge locale={locale} status={item.status} />
        <time dateTime={item.createdAt}>{formatEnquiryTime(locale, item.createdAt)}</time>
      </div>
      {item.direction === "incoming" ? (
        <>
          <p>
            <span className="k">{copy.buyer}</span> {item.buyerName}
          </p>
          {item.contactEmail ? (
            <p>
              <span className="k">{copy.contact}</span> {item.contactEmail}
            </p>
          ) : null}
        </>
      ) : null}
      {item.message ? <p className="enquiry-message">{item.message}</p> : null}
      {item.direction === "incoming" ? (
        <div className="field">
          <label className="flabel" htmlFor={statusId}>
            {copy.statusLabel}
          </label>
          <select
            id={statusId}
            className="input shape-ctrl"
            value={item.status}
            disabled={busy}
            onChange={(event) => onStatus?.(item, event.target.value as EnquiryStatus)}
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {statusLabel(locale, status)}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </article>
  );
}

function StatusBadge({ locale, status }: { locale: Locale; status: EnquiryStatus }) {
  const kind = status === "replied" ? "badge-replied" : status === "closed" ? "badge-closed" : "badge-open";
  return (
    <span className={`badge ${kind} shape-badge`}>
      <StatusIcon status={status} />
      {statusLabel(locale, status)}
    </span>
  );
}

function StatusIcon({ status }: { status: EnquiryStatus }) {
  if (status === "replied") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M5 12.5l5 5 9-11" />
      </svg>
    );
  }
  if (status === "closed") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="6" y="6" width="12" height="12" />
        <path d="M9 9l6 6M15 9l-6 6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v5l3 2" />
    </svg>
  );
}
