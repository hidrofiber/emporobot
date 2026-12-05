import { allowedRequestOrigin } from "@/lib/analytics/origin";
import type { ServiceConfig } from "@/lib/analytics/service-role";
import type { EnquiryMail, SmtpSettings } from "@/lib/enquiries/notify";
import { bearer, empty, isUuid, json, readCaller, readJson, root, rpc, rpcText, serviceHeaders } from "./edge";
import { decisionMail, isNoticeMeasure, type NoticeMeasure } from "./mail";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ModerationDeps = {
  origins: ReadonlySet<string>;
  config: ServiceConfig | null;
  fetchImpl: typeof fetch;
  smtp: SmtpSettings | null;
  sendMail: (mail: EnquiryMail) => Promise<void>;
};

type Notice = {
  id: string;
  measure: NoticeMeasure;
  facts: string;
  legalBasis: string;
  basedOnReport: boolean;
  reportId: string;
  affectedUserId: string;
  listingId: string;
  reporterNotified: boolean;
  userNotified: boolean;
};

export async function handleModerationNotice(request: Request, deps: ModerationDeps): Promise<Response> {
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
  const admin = await rpc(deps.config, deps.fetchImpl, "is_admin", {});
  if (!admin.ok || rpcText(admin.text) === "false" || admin.text === "false") {
    const asUser = await userRpc(deps, jwt, "is_admin", {});
    if (!asUser) return json(403, { error: "forbidden" }, origin);
  }

  const parsed = await readJson(request);
  if (!parsed.ok) return json(400, { error: "target" }, origin);
  const listingId = uuidField(parsed.body.listing_id);
  const userId = uuidField(parsed.body.user_id);
  const reportId = uuidField(parsed.body.report_id);
  if (!listingId && !userId && !reportId) return json(400, { error: "target" }, origin);

  const notice = await loadNotice(deps, { listingId, userId, reportId });
  if (!notice) return json(404, { error: "not_found" }, origin);
  if (!deps.smtp) return json(200, { sent: false, reason: "smtp_not_configured" }, origin);

  let reporterSent = notice.reporterNotified || !notice.basedOnReport;
  let userSent = notice.userNotified || notice.measure === "report_closed";
  try {
    if (!reporterSent) {
      const reporters = await loadReporters(deps, notice);
      for (const reporter of reporters) {
        await deps.sendMail(
          decisionMail(
            {
              from: deps.smtp.from,
              to: reporter.email,
              locale: reporter.locale,
              measure: notice.measure,
              facts: notice.facts,
              legalBasis: notice.legalBasis,
              basedOnReport: true,
              reference: notice.reportId || notice.id,
            },
            "reporter",
          ),
        );
      }
      reporterSent = true;
      await patchNotice(deps, notice.id, { reporter_notified_at: new Date().toISOString() });
    }
    if (!userSent && notice.affectedUserId) {
      const email = await readUserEmail(deps, notice.affectedUserId);
      if (email) {
        const locale = await readLocale(deps, notice.affectedUserId);
        await deps.sendMail(
          decisionMail(
            {
              from: deps.smtp.from,
              to: email,
              locale,
              measure: notice.measure,
              facts: notice.facts,
              legalBasis: notice.legalBasis,
              basedOnReport: notice.basedOnReport,
              reference: notice.id,
            },
            "user",
          ),
        );
      }
      userSent = true;
      await patchNotice(deps, notice.id, { user_notified_at: new Date().toISOString() });
    }
  } catch {
    return json(200, { sent: false, reason: "smtp_failed" }, origin);
  }
  return json(200, { sent: reporterSent || userSent }, origin);
}

async function userRpc(deps: ModerationDeps, jwt: string, name: string, args: Record<string, unknown>) {
  const config = deps.config;
  if (!config) return false;
  const response = await deps.fetchImpl(`${root(config)}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      accept: "application/json",
      apikey: config.serviceRoleKey,
      authorization: `Bearer ${jwt}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!response.ok) return false;
  const text = (await response.text()).trim();
  return text === "true";
}

async function loadNotice(
  deps: ModerationDeps,
  target: { listingId: string; userId: string; reportId: string },
): Promise<Notice | null> {
  const config = deps.config;
  if (!config) return null;
  const url = new URL(`${root(config)}/rest/v1/moderation_notices`);
  url.searchParams.set(
    "select",
    "id,measure,facts,legal_basis,based_on_report,report_id,affected_user_id,listing_id,reporter_notified_at,user_notified_at",
  );
  url.searchParams.set("order", "created_at.desc");
  url.searchParams.set("limit", "1");
  if (target.reportId) url.searchParams.set("report_id", `eq.${target.reportId}`);
  else if (target.listingId) url.searchParams.set("listing_id", `eq.${target.listingId}`);
  else url.searchParams.set("affected_user_id", `eq.${target.userId}`);
  const response = await deps.fetchImpl(url, { headers: serviceHeaders(config) });
  if (!response.ok) return null;
  const rows = (await response.json()) as Record<string, unknown>[];
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return null;
  const measure = text(row.measure);
  const id = text(row.id);
  if (!isNoticeMeasure(measure) || !isUuid(id)) return null;
  return {
    id,
    measure,
    facts: text(row.facts),
    legalBasis: text(row.legal_basis),
    basedOnReport: row.based_on_report === true,
    reportId: text(row.report_id),
    affectedUserId: text(row.affected_user_id),
    listingId: text(row.listing_id),
    reporterNotified: Boolean(row.reporter_notified_at),
    userNotified: Boolean(row.user_notified_at),
  };
}

async function loadReporters(deps: ModerationDeps, notice: Notice) {
  const config = deps.config;
  if (!config) return [];
  const url = new URL(`${root(config)}/rest/v1/${notice.listingId || notice.reportId ? "content_reports" : "listings"}`);
  if (notice.listingId && isUuid(notice.listingId)) {
    url.searchParams.set("select", "reporter_email,reporter_locale");
    url.searchParams.set("listing_id", `eq.${notice.listingId}`);
  } else if (notice.reportId && isUuid(notice.reportId)) {
    url.searchParams.set("select", "reporter_email,reporter_locale");
    url.searchParams.set("id", `eq.${notice.reportId}`);
  } else if (notice.affectedUserId && isUuid(notice.affectedUserId)) {
    url.searchParams.set("seller_id", `eq.${notice.affectedUserId}`);
    url.searchParams.set("select", "content_reports(reporter_email,reporter_locale)");
  } else {
    return [];
  }
  const response = await deps.fetchImpl(url, { headers: serviceHeaders(config) });
  if (!response.ok) return [];
  const rows = (await response.json()) as Record<string, unknown>[];
  const flat: Record<string, unknown>[] = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    const nested = row.content_reports;
    if (Array.isArray(nested)) flat.push(...(nested as Record<string, unknown>[]));
    else flat.push(row);
  }
  const seen = new Set<string>();
  const people: { email: string; locale: string }[] = [];
  for (const row of flat) {
    const email = text(row.reporter_email).trim().toLowerCase();
    if (!EMAIL.test(email) || seen.has(email)) continue;
    seen.add(email);
    people.push({ email, locale: text(row.reporter_locale) === "en" ? "en" : "de" });
  }
  return people;
}

async function readUserEmail(deps: ModerationDeps, userId: string) {
  const config = deps.config;
  if (!config || !isUuid(userId)) return "";
  const response = await deps.fetchImpl(`${root(config)}/auth/v1/admin/users/${userId}`, {
    headers: serviceHeaders(config),
  });
  if (!response.ok) return "";
  const body = (await response.json()) as { email?: unknown };
  const email = text(body.email).trim().toLowerCase();
  return EMAIL.test(email) ? email : "";
}

async function readLocale(deps: ModerationDeps, userId: string) {
  const config = deps.config;
  if (!config) return "de";
  const url = new URL(`${root(config)}/rest/v1/profiles`);
  url.searchParams.set("id", `eq.${userId}`);
  url.searchParams.set("select", "locale");
  const response = await deps.fetchImpl(url, { headers: serviceHeaders(config) });
  if (!response.ok) return "de";
  const rows = (await response.json()) as { locale?: unknown }[];
  return Array.isArray(rows) && rows[0]?.locale === "en" ? "en" : "de";
}

async function patchNotice(deps: ModerationDeps, id: string, body: Record<string, string>) {
  const config = deps.config;
  if (!config) return;
  const url = new URL(`${root(config)}/rest/v1/moderation_notices`);
  url.searchParams.set("id", `eq.${id}`);
  await deps.fetchImpl(url, {
    method: "PATCH",
    headers: { ...serviceHeaders(config), "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify(body),
  });
}

function uuidField(value: unknown) {
  const textValue = typeof value === "string" ? value.trim() : "";
  return isUuid(textValue) ? textValue : "";
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}
