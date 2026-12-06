import { platformClientIp } from "@/lib/analytics/ip";
import { sha256Hex } from "@/lib/analytics/hash";
import { allowedRequestOrigin } from "@/lib/analytics/origin";
import type { ServiceConfig } from "@/lib/analytics/service-role";
import { notifyOrigins, smtpFromEnv, type EnquiryMail, type SmtpSettings } from "@/lib/enquiries/notify";
import { reportAckMail } from "./mail";
import { acceptsJson, PUBLIC_REPORT_BODY_BYTES, validPublicReport, type PublicReportDraft } from "./public-report";
import { empty, json, readJson, root, rpc, rpcText, serviceHeaders } from "./edge";

export type PublicReportDeps = {
  origins: ReadonlySet<string>;
  config: ServiceConfig | null;
  fetchImpl: typeof fetch;
  smtp: SmtpSettings | null;
  sendMail: (mail: EnquiryMail) => Promise<void>;
};

export function publicReportOrigins(extra: string | undefined) {
  return notifyOrigins(extra);
}

export { smtpFromEnv };

export async function handlePublicReport(request: Request, deps: PublicReportDeps): Promise<Response> {
  const origin = allowedRequestOrigin(request.headers, deps.origins);
  if (request.method === "OPTIONS") return empty(204, origin);
  if (request.method !== "POST") return json(405, { error: "method" }, origin);
  if (!acceptsJson(request)) return json(415, { error: "unsupported_media" }, origin);
  if (!deps.config) return json(503, { error: "unavailable" }, origin);

  const parsed = await readJson(request, PUBLIC_REPORT_BODY_BYTES);
  if (!parsed.ok) return json(400, { error: "invalid" }, origin);
  if (text(parsed.body.company_website).trim()) return json(200, { accepted: true }, origin);

  const draft = draftFrom(parsed.body);
  const locale = parsed.body.locale === "en" ? "en" : "de";
  const report = validPublicReport(locale, draft);
  if (!report) return json(400, { error: "invalid" }, origin);

  let pepper = "";
  try {
    const pepperCall = await rpc(deps.config, deps.fetchImpl, "report_rate_pepper", {});
    pepper = rpcText(pepperCall.text) ?? "";
    if (!pepperCall.ok || !pepper) return json(503, { error: "unavailable" }, origin);
  } catch {
    return json(503, { error: "unavailable" }, origin);
  }

  const ip = platformClientIp(request.headers);
  const rateHash = await sha256Hex(`${pepper}|${ip ?? "none"}`);
  const inserted = await rpc(deps.config, deps.fetchImpl, "submit_public_content_report", {
    p_content_ref: report.contentRef,
    p_category: report.category,
    p_subject: report.subject,
    p_statement: report.statement,
    p_reporter_name: report.name,
    p_reporter_email: report.email,
    p_good_faith: true,
    p_rate_hash: rateHash,
    p_locale: report.locale,
  });
  if (!inserted.ok) {
    if (inserted.text.includes("rate_limited")) return json(429, { error: "rate_limited" }, origin);
    return json(400, { error: "invalid" }, origin);
  }
  const id = rpcText(inserted.text);
  if (!id) return json(400, { error: "invalid" }, origin);

  let mailed = false;
  if (report.email && deps.smtp) {
    try {
      await deps.sendMail(reportAckMail({ from: deps.smtp.from, to: report.email, locale: report.locale, reference: id }));
      mailed = true;
      await markAck(deps, id);
    } catch {
      mailed = false;
    }
  }
  return json(200, { accepted: true, reference: id, mailed }, origin);
}

async function markAck(deps: PublicReportDeps, id: string) {
  const config = deps.config;
  if (!config) return;
  const url = new URL(`${root(config)}/rest/v1/content_reports`);
  url.searchParams.set("id", `eq.${id}`);
  await deps.fetchImpl(url, {
    method: "PATCH",
    headers: { ...serviceHeaders(config), "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify({ ack_sent_at: new Date().toISOString() }),
  }).catch(() => undefined);
}

function draftFrom(body: Record<string, unknown>): PublicReportDraft {
  return {
    contentRef: text(body.content_ref),
    category: text(body.category),
    statement: text(body.statement),
    name: text(body.name),
    email: text(body.email),
    goodFaith: body.good_faith === true,
    companyWebsite: text(body.company_website),
  };
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}
