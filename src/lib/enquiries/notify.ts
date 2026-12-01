import { allowedOriginSet, allowedRequestOrigin } from "@/lib/analytics/origin";
import { readLimitedBody } from "@/lib/analytics/http";
import type { ServiceConfig } from "@/lib/analytics/service-role";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INBOX = "https://emporobot.com";

export type SmtpSettings = {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
};

export type EnquiryMail = {
  from: string;
  to: string;
  subject: string;
  text: string;
};

export type NotifyDeps = {
  origins: ReadonlySet<string>;
  config: ServiceConfig | null;
  fetchImpl: typeof fetch;
  smtp: SmtpSettings | null;
  sendMail: (mail: EnquiryMail) => Promise<void>;
};

type NotifyBody = { sent: true } | { sent: false; reason: string } | { error: string };

export function notifyOrigins(extra: string | undefined) {
  return allowedOriginSet(extra);
}

export function smtpFromEnv(read: (name: string) => string | undefined): SmtpSettings | null {
  const host = read("SMTP_HOST")?.trim() ?? "";
  const port = Number(read("SMTP_PORT")?.trim());
  const user = read("SMTP_USER")?.trim() ?? "";
  const pass = read("SMTP_PASS") ?? "";
  const from = read("SMTP_FROM")?.trim() ?? "";
  if (!host || !user || pass.trim() === "" || !from) return null;
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  if (hasBreak(host) || hasBreak(user) || hasBreak(pass) || hasBreak(from)) return null;
  if (!EMAIL.test(from)) return null;
  return { host, port, user, pass, from };
}

export function headerSafe(value: string) {
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

export function buildEnquiryMail(input: {
  from: string;
  to: string;
  locale: string;
  title: string;
  buyerName: string;
  message: string;
}): EnquiryMail {
  const locale = input.locale === "en" ? "en" : "de";
  const title = headerSafe(input.title) || (locale === "de" ? "Inserat" : "Listing");
  const buyerName = headerSafe(input.buyerName) || (locale === "de" ? "Interessent" : "Buyer");
  const message = input.message.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\u0000/g, "").trim();
  const link = `${INBOX}/${locale}/konto/anfragen/`;
  const subject = headerSafe(locale === "de" ? `Neue Kaufanfrage zu „${title}“` : `New purchase enquiry for “${title}”`);
  const text =
    locale === "de"
      ? [
          "Guten Tag,",
          "",
          `zu deinem Inserat „${title}“ liegt eine neue Kaufanfrage vor.`,
          "",
          `Name: ${buyerName}`,
          "Nachricht:",
          message,
          "",
          "Die Anfragen siehst du unter:",
          link,
          "",
          "Emporobot vermittelt nur. Vertrag, Zahlung und Übergabe laufen direkt zwischen Käufer und Verkäufer.",
        ].join("\n")
      : [
          "Hello,",
          "",
          `there is a new purchase enquiry for your listing “${title}”.`,
          "",
          `Name: ${buyerName}`,
          "Message:",
          message,
          "",
          "You can read enquiries at:",
          link,
          "",
          "Emporobot only introduces the parties. Contract, payment and handover stay between buyer and seller.",
        ].join("\n");
  return { from: headerSafe(input.from), to: headerSafe(input.to), subject, text };
}

export async function handleNotifyPurchaseRequest(request: Request, deps: NotifyDeps): Promise<Response> {
  const origin = allowedRequestOrigin(request.headers, deps.origins);
  if (request.method === "OPTIONS") return empty(204, origin);
  if (request.method !== "POST") return json(405, { error: "method" }, origin);

  const header = request.headers.get("authorization") ?? "";
  const jwt = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!jwt || !deps.config) return json(401, { error: "unauthorized" }, origin);

  let caller: string | null = null;
  try {
    caller = await readCaller(deps, jwt);
  } catch {
    return json(401, { error: "unauthorized" }, origin);
  }
  if (!caller) return json(401, { error: "unauthorized" }, origin);

  const parsed = await readJson(request);
  if (!parsed.ok) return json(400, { error: "request_id" }, origin);
  const requestId = typeof parsed.body.request_id === "string" ? parsed.body.request_id.trim() : "";
  if (!UUID.test(requestId)) return json(400, { error: "request_id" }, origin);

  try {
    const row = await readRequest(deps, requestId);
    if (!row) return json(404, { error: "not_found" }, origin);
    if (row.buyerId !== caller) return json(403, { error: "forbidden" }, origin);
    const listing = await readListing(deps, row.listingId);
    if (!listing) return json(404, { error: "not_found" }, origin);
    const sellerEmail = await readSellerEmail(deps, listing.sellerId);
    if (!sellerEmail) return json(200, { sent: false, reason: "seller_email_unavailable" }, origin);
    if (!deps.smtp) return json(200, { sent: false, reason: "smtp_not_configured" }, origin);
    const claimed = await claimNotification(deps, requestId);
    if (claimed === "already") return json(200, { sent: false, reason: "already_notified" }, origin);
    if (claimed !== "claimed") return json(200, { sent: false, reason: "smtp_failed" }, origin);
    try {
      const locale = await readLocale(deps, listing.sellerId);
      const mail = buildEnquiryMail({
        from: deps.smtp.from,
        to: sellerEmail,
        locale,
        title: listing.title,
        buyerName: row.buyerName,
        message: row.message,
      });
      await deps.sendMail(mail);
    } catch {
      await releaseNotification(deps, requestId);
      return json(200, { sent: false, reason: "smtp_failed" }, origin);
    }
    return json(200, { sent: true }, origin);
  } catch {
    return json(200, { sent: false, reason: "smtp_failed" }, origin);
  }
}

function hasBreak(value: string) {
  return value.includes("\n") || value.includes("\r");
}

async function readJson(request: Request): Promise<{ ok: true; body: { request_id?: unknown } } | { ok: false }> {
  const body = await readLimitedBody(request);
  if (!body.ok) return { ok: false };
  try {
    const text = new TextDecoder().decode(body.bytes).trim();
    if (!text) return { ok: false };
    const parsed = JSON.parse(text) as { request_id?: unknown };
    if (!parsed || typeof parsed !== "object") return { ok: false };
    return { ok: true, body: parsed };
  } catch {
    return { ok: false };
  }
}

async function readCaller(deps: NotifyDeps, jwt: string) {
  const config = deps.config;
  if (!config) return null;
  const response = await deps.fetchImpl(`${root(config)}/auth/v1/user`, {
    headers: { authorization: `Bearer ${jwt}`, apikey: config.serviceRoleKey },
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { id?: unknown };
  return typeof body.id === "string" && UUID.test(body.id) ? body.id : null;
}

async function readRequest(deps: NotifyDeps, id: string) {
  const config = deps.config;
  if (!config) return null;
  const url = new URL(`${root(config)}/rest/v1/purchase_requests`);
  url.searchParams.set("id", `eq.${id}`);
  url.searchParams.set("select", "id,buyer_id,buyer_name,message,listing_id");
  const response = await deps.fetchImpl(url, { headers: serviceHeaders(config) });
  if (!response.ok) return null;
  const rows = (await response.json()) as Record<string, unknown>[];
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return null;
  const buyerId = text(row.buyer_id);
  const listingId = text(row.listing_id);
  if (!UUID.test(buyerId) || !UUID.test(listingId)) return null;
  return {
    buyerId,
    listingId,
    buyerName: text(row.buyer_name),
    message: text(row.message),
  };
}

async function readListing(deps: NotifyDeps, id: string) {
  const config = deps.config;
  if (!config) return null;
  const url = new URL(`${root(config)}/rest/v1/listings`);
  url.searchParams.set("id", `eq.${id}`);
  url.searchParams.set("select", "id,title,seller_id");
  const response = await deps.fetchImpl(url, { headers: serviceHeaders(config) });
  if (!response.ok) return null;
  const rows = (await response.json()) as Record<string, unknown>[];
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return null;
  const sellerId = text(row.seller_id);
  if (!UUID.test(sellerId)) return null;
  return { sellerId, title: text(row.title) };
}

async function readSellerEmail(deps: NotifyDeps, sellerId: string) {
  const config = deps.config;
  if (!config) return null;
  const response = await deps.fetchImpl(`${root(config)}/auth/v1/admin/users/${sellerId}`, {
    headers: serviceHeaders(config),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { email?: unknown };
  const email = typeof body.email === "string" ? body.email.trim() : "";
  return EMAIL.test(email) ? email : null;
}

async function claimNotification(deps: NotifyDeps, id: string): Promise<"claimed" | "already" | "failed"> {
  const config = deps.config;
  if (!config) return "failed";
  const url = new URL(`${root(config)}/rest/v1/purchase_requests`);
  url.searchParams.set("id", `eq.${id}`);
  url.searchParams.set("notified_at", "is.null");
  const response = await deps.fetchImpl(url, {
    method: "PATCH",
    headers: {
      ...serviceHeaders(config),
      "content-type": "application/json",
      prefer: "return=representation",
    },
    body: JSON.stringify({ notified_at: new Date().toISOString() }),
  });
  if (!response.ok) return "failed";
  const rows = (await response.json()) as unknown;
  return Array.isArray(rows) && rows.length > 0 ? "claimed" : "already";
}

async function releaseNotification(deps: NotifyDeps, id: string) {
  const config = deps.config;
  if (!config) return;
  const url = new URL(`${root(config)}/rest/v1/purchase_requests`);
  url.searchParams.set("id", `eq.${id}`);
  await deps.fetchImpl(url, {
    method: "PATCH",
    headers: {
      ...serviceHeaders(config),
      "content-type": "application/json",
      prefer: "return=minimal",
    },
    body: JSON.stringify({ notified_at: null }),
  }).catch(() => undefined);
}

async function readLocale(deps: NotifyDeps, sellerId: string) {
  const config = deps.config;
  if (!config) return "de";
  try {
    const url = new URL(`${root(config)}/rest/v1/profiles`);
    url.searchParams.set("id", `eq.${sellerId}`);
    url.searchParams.set("select", "locale");
    const response = await deps.fetchImpl(url, { headers: serviceHeaders(config) });
    if (!response.ok) return "de";
    const rows = (await response.json()) as { locale?: unknown }[];
    return Array.isArray(rows) && rows[0]?.locale === "en" ? "en" : "de";
  } catch {
    return "de";
  }
}

function root(config: ServiceConfig) {
  return config.url.replace(/\/$/, "");
}

function serviceHeaders(config: ServiceConfig): Record<string, string> {
  return {
    accept: "application/json",
    apikey: config.serviceRoleKey,
    authorization: `Bearer ${config.serviceRoleKey}`,
  };
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function empty(status: number, origin: string | null) {
  return withCors(new Response(null, { status, headers: { "cache-control": "no-store" } }), origin);
}

function json(status: number, body: NotifyBody, origin: string | null) {
  return withCors(
    new Response(JSON.stringify(body), {
      status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    }),
    origin,
  );
}

function withCors(response: Response, origin: string | null) {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-methods", "POST, OPTIONS");
  headers.set("access-control-allow-headers", "authorization, content-type, apikey");
  headers.set("access-control-max-age", "86400");
  headers.set("vary", "Origin");
  if (origin) headers.set("access-control-allow-origin", origin);
  return new Response(response.body, { status: response.status, headers });
}
