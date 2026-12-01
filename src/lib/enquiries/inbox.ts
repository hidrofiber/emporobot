import type { Locale } from "@/i18n/routing";
import type { EnquiryStatus } from "./copy";

export type InboxDirection = "incoming" | "outgoing";

export type InboxItem = {
  id: string;
  listingId: string;
  listingTitle: string;
  direction: InboxDirection;
  buyerName: string;
  contactEmail: string | null;
  message: string;
  status: EnquiryStatus;
  createdAt: string;
};

const LISTING_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeEnquiryStatus(value: string): EnquiryStatus {
  if (value === "replied" || value === "accepted") return "replied";
  if (value === "closed" || value === "declined" || value === "withdrawn") return "closed";
  return "open";
}

export function listingHref(listingId: string): string | null {
  const id = listingId.trim().toLowerCase();
  if (!LISTING_ID.test(id)) return null;
  return `/angebot/?slug=${id}`;
}

/** Baut die Postfachzeile. seller_email und jede andere Verkäuferadresse fallen weg. */
export function toInboxItem(row: unknown): InboxItem | null {
  if (!row || typeof row !== "object") return null;
  const record = row as Record<string, unknown>;
  const id = text(record.id);
  const listingId = text(record.listing_id);
  const direction = record.direction === "incoming" ? "incoming" : record.direction === "outgoing" ? "outgoing" : null;
  const createdAt = text(record.created_at);
  if (!id || !listingId || !direction || !createdAt) return null;
  const contact = direction === "incoming" ? text(record.buyer_email) : null;
  return {
    id,
    listingId,
    listingTitle: text(record.listing_title) || "",
    direction,
    buyerName: text(record.buyer_name),
    contactEmail: contact,
    message: text(record.message),
    status: normalizeEnquiryStatus(text(record.status)),
    createdAt,
  };
}

export function splitInbox(rows: readonly unknown[]) {
  const incoming: InboxItem[] = [];
  const outgoing: InboxItem[] = [];
  for (const row of rows) {
    const item = toInboxItem(row);
    if (!item) continue;
    if (item.direction === "incoming") incoming.push(item);
    else outgoing.push(item);
  }
  return { incoming, outgoing };
}

export function formatEnquiryTime(locale: Locale, iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}
