import { allowedRequestOrigin } from "@/lib/analytics/origin";
import type { ServiceConfig } from "@/lib/analytics/service-role";
import type { EnquiryMail, SmtpSettings } from "@/lib/enquiries/notify";
import { bearer, empty, isUuid, json, readCaller, readJson, root, serviceHeaders } from "./edge";
import { reportAckMail } from "./mail";

export type AckDeps = {
  origins: ReadonlySet<string>;
  config: ServiceConfig | null;
  fetchImpl: typeof fetch;
  smtp: SmtpSettings | null;
  sendMail: (mail: EnquiryMail) => Promise<void>;
};

export async function handleReportAck(request: Request, deps: AckDeps): Promise<Response> {
  const origin = allowedRequestOrigin(request.headers, deps.origins);
  if (request.method === "OPTIONS") return empty(204, origin);
  if (request.method !== "POST") return json(405, { error: "method" }, origin);
  const jwt = bearer(request);
  if (!jwt || !deps.config) return json(401, { error: "unauthorized" }, origin);

  let caller: string | null = null;
  try {
    caller = await readCaller(deps.config, deps.fetchImpl, jwt);
  } catch {
    return json(401, { error: "unauthorized" }, origin);
  }
  if (!caller) return json(401, { error: "unauthorized" }, origin);

  const parsed = await readJson(request);
  if (!parsed.ok) return json(400, { error: "report_id" }, origin);
  const reportId = typeof parsed.body.report_id === "string" ? parsed.body.report_id.trim() : "";
  if (!isUuid(reportId)) return json(400, { error: "report_id" }, origin);

  const row = await loadReport(deps, reportId);
  if (!row || row.reporterUserId !== caller) return json(404, { error: "not_found" }, origin);
  if (!row.email) return json(200, { sent: false, reason: "no_email" }, origin);
  if (row.ackSent) return json(200, { sent: false, reason: "already_notified" }, origin);
  if (!deps.smtp) return json(200, { sent: false, reason: "smtp_not_configured" }, origin);
  const claimed = await claimAck(deps, reportId);
  if (claimed === "already") return json(200, { sent: false, reason: "already_notified" }, origin);
  if (claimed !== "claimed") return json(200, { sent: false, reason: "smtp_failed" }, origin);
  try {
    await deps.sendMail(
      reportAckMail({ from: deps.smtp.from, to: row.email, locale: row.locale, reference: reportId }),
    );
  } catch {
    await releaseAck(deps, reportId);
    return json(200, { sent: false, reason: "smtp_failed" }, origin);
  }
  return json(200, { sent: true }, origin);
}

type ReportRow = { reporterUserId: string; email: string; locale: string; ackSent: boolean };

async function loadReport(deps: AckDeps, id: string): Promise<ReportRow | null> {
  const config = deps.config;
  if (!config) return null;
  const url = new URL(`${root(config)}/rest/v1/content_reports`);
  url.searchParams.set("id", `eq.${id}`);
  url.searchParams.set("select", "reporter_user_id,reporter_email,reporter_locale,ack_sent_at");
  const response = await deps.fetchImpl(url, { headers: serviceHeaders(config) });
  if (!response.ok) return null;
  const rows = (await response.json()) as Record<string, unknown>[];
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return null;
  const reporterUserId = text(row.reporter_user_id);
  if (!isUuid(reporterUserId)) return null;
  return {
    reporterUserId,
    email: text(row.reporter_email),
    locale: text(row.reporter_locale) === "en" ? "en" : "de",
    ackSent: Boolean(row.ack_sent_at),
  };
}

async function claimAck(deps: AckDeps, id: string): Promise<"claimed" | "already" | "failed"> {
  const config = deps.config;
  if (!config) return "failed";
  const url = new URL(`${root(config)}/rest/v1/content_reports`);
  url.searchParams.set("id", `eq.${id}`);
  url.searchParams.set("ack_sent_at", "is.null");
  const response = await deps.fetchImpl(url, {
    method: "PATCH",
    headers: { ...serviceHeaders(config), "content-type": "application/json", prefer: "return=representation" },
    body: JSON.stringify({ ack_sent_at: new Date().toISOString() }),
  });
  if (!response.ok) return "failed";
  const rows = (await response.json()) as unknown;
  return Array.isArray(rows) && rows.length > 0 ? "claimed" : "already";
}

async function releaseAck(deps: AckDeps, id: string) {
  const config = deps.config;
  if (!config) return;
  const url = new URL(`${root(config)}/rest/v1/content_reports`);
  url.searchParams.set("id", `eq.${id}`);
  await deps.fetchImpl(url, {
    method: "PATCH",
    headers: { ...serviceHeaders(config), "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify({ ack_sent_at: null }),
  }).catch(() => undefined);
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}
