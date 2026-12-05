const DAY = 24 * 60 * 60 * 1000;

export type DoiState = "confirmed" | "pending" | "expired";
export type ReviewReason = "merchant" | "new_customer" | "reported";
export type ReviewStatus = "open" | "approved" | "rejected";
export type AccountStatus = "active" | "restricted" | "suspended";
export type ReportStatus = "open" | "review" | "closed";
export type PendingKind = "waitlist.export" | "profile.export" | "profile.delete";

export type WaitlistRow = {
  id: string;
  email: string;
  locale: string;
  status: string;
  doiState: DoiState;
  source: string | null;
  consentAt: string | null;
  confirmedAt: string | null;
  createdAt: string;
};

export type AccountRow = {
  id: string;
  displayName: string;
  sellerType: "privat" | "haendler";
  country: string;
  locale: string;
  legacyRole: string;
  createdAt: string;
  status: AccountStatus;
  merchantVerifiedAt: string | null;
  roles: string[];
  listings: number;
  requests: number;
  openReports: number;
};

export type ReviewRow = {
  id: string;
  listingId: string;
  title: string;
  sellerId: string;
  sellerName: string;
  country: string;
  city: string;
  priceAmountMinor: number;
  priceCurrency: string;
  offerType: string;
  conditionCode: string;
  knownDefects: string | null;
  selfDisclosure: boolean;
  reason: ReviewReason;
  status: ReviewStatus;
  openedAt: string;
  decisionReason: string | null;
};

export type ReportRow = {
  id: string;
  createdAt: string;
  listingId: string | null;
  listingTitle: string | null;
  subject: string;
  statement: string;
  reporterName: string;
  reporterEmail: string;
  goodFaith: boolean;
  urgent: boolean;
  status: ReportStatus;
  decisionReason: string | null;
};

export type PendingAction = {
  id: string;
  actorId: string;
  action: PendingKind;
  targetId: string | null;
  reason: string;
  confirmAfter: string;
};

export type OverviewCounts = {
  registrations: number;
  registrationsPrior: number;
  activeListings: number;
  inReview: number;
  inquiries: number;
  waitlist: number;
  waitlistDe: number;
  waitlistEn: number;
  openReports: number;
  overdueReports: number;
};

export type AdminOps = {
  signups: WaitlistRow[];
  accounts: AccountRow[];
  reviews: ReviewRow[];
  reports: ReportRow[];
  pending: PendingAction[];
  counts: OverviewCounts;
  titles: Record<string, string>;
  inquiryAt: string[];
};

export type RawOps = {
  signups: Record<string, unknown>[];
  profiles: Record<string, unknown>[];
  states: Record<string, unknown>[];
  roles: Record<string, unknown>[];
  listings: Record<string, unknown>[];
  reviews: Record<string, unknown>[];
  requests: Record<string, unknown>[];
  reports: Record<string, unknown>[];
  pending: Record<string, unknown>[];
};

export function mapOps(raw: RawOps, now = Date.now()): AdminOps {
  const signups = raw.signups.flatMap(signupRow).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const listings = raw.listings.flatMap(listingRow);
  const listingById = new Map(listings.map((row) => [row.id, row]));
  const nameById = new Map(raw.profiles.flatMap((row) => {
    const id = text(row.id);
    const name = text(row.display_name);
    return id && name ? [[id, name] as const] : [];
  }));
  const reviews = raw.reviews.flatMap((row) => reviewRow(row, listingById, nameById));
  const reports = raw.reports.flatMap((row) => reportRow(row, listingById)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const states = new Map(raw.states.flatMap((row) => {
    const id = text(row.user_id);
    return id ? [[id, row] as const] : [];
  }));
  const roles = new Map<string, string[]>();
  for (const row of raw.roles) {
    const id = text(row.user_id);
    const role = text(row.role);
    if (!id || !role) continue;
    roles.set(id, [...(roles.get(id) ?? []), role].sort());
  }
  const listingCount = new Map<string, number>();
  for (const row of listings) listingCount.set(row.sellerId, (listingCount.get(row.sellerId) ?? 0) + 1);
  const requestCount = new Map<string, number>();
  for (const row of raw.requests) {
    const buyer = text(row.buyer_id);
    if (buyer) requestCount.set(buyer, (requestCount.get(buyer) ?? 0) + 1);
    const listing = listingById.get(text(row.listing_id) ?? "");
    if (listing) requestCount.set(listing.sellerId, (requestCount.get(listing.sellerId) ?? 0) + 1);
  }
  const reportCount = new Map<string, number>();
  for (const row of reports) {
    if (row.status === "closed" || !row.listingId) continue;
    const listing = listingById.get(row.listingId);
    if (!listing) continue;
    reportCount.set(listing.sellerId, (reportCount.get(listing.sellerId) ?? 0) + 1);
  }
  const accounts = raw.profiles.flatMap((row) => accountRow(row, states, roles, listingCount, requestCount, reportCount))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  const pending = raw.pending.flatMap(pendingRow);
  const titles: Record<string, string> = {};
  for (const row of listings) titles[row.id] = row.title;
  const inquiryAt = raw.requests.flatMap((row) => {
    const at = text(row.created_at);
    return at ? [at] : [];
  });
  return {
    signups,
    accounts,
    reviews: reviews.sort((a, b) => b.openedAt.localeCompare(a.openedAt)),
    reports,
    pending,
    counts: summarize({ signups, accounts, listings, reviews, requests: raw.requests, reports, now }),
    titles,
    inquiryAt,
  };
}

export function summarize(input: {
  signups: WaitlistRow[];
  accounts: AccountRow[];
  listings: { status: string; sellerId: string }[];
  reviews: ReviewRow[];
  requests: Record<string, unknown>[];
  reports: ReportRow[];
  now: number;
}): OverviewCounts {
  const week = input.now - 7 * DAY;
  const prior = input.now - 14 * DAY;
  let registrations = 0;
  let registrationsPrior = 0;
  for (const account of input.accounts) {
    const at = Date.parse(account.createdAt);
    if (!Number.isFinite(at)) continue;
    if (at >= week) registrations += 1;
    else if (at >= prior) registrationsPrior += 1;
  }
  const openReports = input.reports.filter((row) => row.status !== "closed");
  return {
    registrations,
    registrationsPrior,
    activeListings: input.listings.filter((row) => row.status === "published").length,
    inReview: input.reviews.filter((row) => row.status === "open").length,
    inquiries: input.requests.filter((row) => {
      const at = Date.parse(text(row.created_at) ?? "");
      return Number.isFinite(at) && at >= week;
    }).length,
    waitlist: input.signups.length,
    waitlistDe: input.signups.filter((row) => row.locale === "de").length,
    waitlistEn: input.signups.filter((row) => row.locale === "en").length,
    openReports: openReports.length,
    overdueReports: openReports.filter((row) => reportClock(row, input.now).tone === "late").length,
  };
}

export function reportClock(row: Pick<ReportRow, "createdAt" | "urgent">, now = Date.now()) {
  const goal = row.urgent ? 24 : 48;
  const due = Date.parse(row.createdAt) + goal * 60 * 60 * 1000;
  const left = due - now;
  const hours = Math.max(1, Math.round(Math.abs(left) / (60 * 60 * 1000)));
  const tone = left < 0 ? "late" : left < 12 * 60 * 60 * 1000 ? "soon" : "ok";
  return { tone, hours, goal } as const;
}

export function olderThan24h(iso: string, now = Date.now()) {
  const at = Date.parse(iso);
  return Number.isFinite(at) && now - at >= DAY;
}

export function actionError(message: string): "self" | "early" | "reason" | "basis" | "last" | "pending" | "failed" {
  if (message.includes("self_lockout")) return "self";
  if (message.includes("too early")) return "early";
  if (message.includes("last_owner")) return "last";
  if (message.includes("legal basis required")) return "basis";
  if (message.includes("reason required")) return "reason";
  if (message.includes("already pending")) return "pending";
  return "failed";
}

export const ROLE_CATALOG = ["owner", "admin", "moderator", "support", "analyst", "merchant_ops"] as const;

function signupRow(row: Record<string, unknown>): WaitlistRow[] {
  const id = text(row.id);
  const email = text(row.email);
  const createdAt = text(row.created_at);
  const doi = text(row.doi_state);
  if (!id || !email || !createdAt) return [];
  const doiState: DoiState = doi === "confirmed" || doi === "expired" ? doi : "pending";
  return [{
    id,
    email,
    locale: text(row.locale) ?? "",
    status: text(row.status) ?? "",
    doiState,
    source: text(row.source),
    consentAt: text(row.consent_at),
    confirmedAt: text(row.confirmed_at),
    createdAt,
  }];
}

function accountRow(
  row: Record<string, unknown>,
  states: Map<string, Record<string, unknown>>,
  roles: Map<string, string[]>,
  listings: Map<string, number>,
  requests: Map<string, number>,
  reports: Map<string, number>,
): AccountRow[] {
  const id = text(row.id);
  const displayName = text(row.display_name);
  const createdAt = text(row.created_at);
  if (!id || !displayName || !createdAt) return [];
  const state = states.get(id);
  const statusText = text(state?.status);
  const status: AccountStatus = statusText === "restricted" || statusText === "suspended" ? statusText : "active";
  const seller = text(row.seller_type) === "haendler" ? "haendler" : "privat";
  return [{
    id,
    displayName,
    sellerType: seller,
    country: text(row.country) ?? "",
    locale: text(row.locale) ?? "",
    legacyRole: text(row.role) ?? "user",
    createdAt,
    status,
    merchantVerifiedAt: text(state?.merchant_verified_at),
    roles: roles.get(id) ?? [],
    listings: listings.get(id) ?? 0,
    requests: requests.get(id) ?? 0,
    openReports: reports.get(id) ?? 0,
  }];
}

type ListingBits = {
  id: string;
  sellerId: string;
  title: string;
  status: string;
  country: string;
  city: string;
  priceAmountMinor: number;
  priceCurrency: string;
  offerType: string;
  conditionCode: string;
  knownDefects: string | null;
  selfDisclosure: boolean;
};

function listingRow(row: Record<string, unknown>): ListingBits[] {
  const id = text(row.id);
  const sellerId = text(row.seller_id);
  const title = text(row.title);
  if (!id || !sellerId || !title) return [];
  const price = numberOrNull(row.price_amount_minor);
  return [{
    id,
    sellerId,
    title,
    status: text(row.status) ?? "",
    country: text(row.location_country) ?? "",
    city: text(row.location_city) ?? "",
    priceAmountMinor: price ?? 0,
    priceCurrency: text(row.price_currency) ?? "",
    offerType: text(row.offer_type) ?? "",
    conditionCode: text(row.condition_code) ?? "",
    knownDefects: text(row.known_defects),
    selfDisclosure: row.self_disclosure_confirmed === true,
  }];
}

function reviewRow(
  row: Record<string, unknown>,
  listings: Map<string, ListingBits>,
  names: Map<string, string>,
): ReviewRow[] {
  const id = text(row.id);
  const listingId = text(row.listing_id);
  const openedAt = text(row.opened_at);
  const reason = text(row.reason);
  const status = text(row.status);
  if (!id || !listingId || !openedAt) return [];
  if (reason !== "merchant" && reason !== "new_customer" && reason !== "reported") return [];
  if (status !== "open" && status !== "approved" && status !== "rejected") return [];
  const listing = listings.get(listingId);
  if (!listing) return [];
  return [{
    id,
    listingId,
    title: listing.title,
    sellerId: listing.sellerId,
    sellerName: names.get(listing.sellerId) ?? listing.sellerId,
    country: listing.country,
    city: listing.city,
    priceAmountMinor: listing.priceAmountMinor,
    priceCurrency: listing.priceCurrency,
    offerType: listing.offerType,
    conditionCode: listing.conditionCode,
    knownDefects: listing.knownDefects,
    selfDisclosure: listing.selfDisclosure,
    reason,
    status,
    openedAt,
    decisionReason: text(row.decision_reason),
  }];
}

function reportRow(row: Record<string, unknown>, listings: Map<string, ListingBits>): ReportRow[] {
  const id = text(row.id);
  const createdAt = text(row.created_at);
  const subject = text(row.subject);
  const statement = text(row.statement);
  const reporterName = text(row.reporter_name);
  const reporterEmail = text(row.reporter_email);
  const status = text(row.status);
  if (!id || !createdAt || !subject || !statement || !reporterName || !reporterEmail) return [];
  if (status !== "open" && status !== "review" && status !== "closed") return [];
  const listingId = text(row.listing_id);
  return [{
    id,
    createdAt,
    listingId,
    listingTitle: listingId ? listings.get(listingId)?.title ?? null : null,
    subject,
    statement,
    reporterName,
    reporterEmail,
    goodFaith: row.good_faith === true,
    urgent: row.urgent === true,
    status,
    decisionReason: text(row.decision_reason),
  }];
}

function pendingRow(row: Record<string, unknown>): PendingAction[] {
  const id = text(row.id);
  const actorId = text(row.actor_id);
  const action = text(row.action);
  const confirmAfter = text(row.confirm_after);
  const reason = text(row.reason);
  if (!id || !actorId || !confirmAfter || !reason) return [];
  if (action !== "waitlist.export" && action !== "profile.export" && action !== "profile.delete") return [];
  if (text(row.status) !== "pending") return [];
  return [{ id, actorId, action, targetId: text(row.target_id), reason, confirmAfter }];
}

function text(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function numberOrNull(value: unknown) {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? number : null;
}
