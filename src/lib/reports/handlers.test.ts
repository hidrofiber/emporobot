import { expect, test } from "vitest";
import type { EnquiryMail, SmtpSettings } from "@/lib/enquiries/notify";
import type { ServiceConfig } from "@/lib/analytics/service-role";
import { decisionMail, reportAckMail } from "./mail";
import { handlePublicReport } from "./public-handler";
import { handleReportAck } from "./ack-handler";
import { handleModerationNotice } from "./moderation-handler";
import { platformClientIp } from "@/lib/analytics/ip";
import { sha256Hex } from "@/lib/analytics/hash";
import { MAX_BODY_BYTES } from "@/lib/analytics/constants";
import { PUBLIC_REPORT_BODY_BYTES, publicReportIssues } from "./public-report";

const config: ServiceConfig = { url: "https://example.supabase.co", serviceRoleKey: "service-key" };
const smtp: SmtpSettings = { host: "smtp.ionos.de", port: 465, user: "mailer", pass: "secret", from: "noreply@emporobot.com" };
const origin = "https://emporobot.com";
const listing = "11111111-1111-4111-8111-111111111111";
const report = "22222222-2222-4222-8222-222222222222";
const user = "33333333-3333-4333-8333-333333333333";
const notice = "44444444-4444-4444-8444-444444444444";

test("acknowledgement and decision mail name the reference, the ground and the complaint path", () => {
  const ack = reportAckMail({ from: smtp.from, to: "ada@example.com", locale: "de", reference: report });
  expect(ack.subject).toContain(report);
  expect(ack.text).toContain("Vorgangsnummer");
  expect(ack.text).toContain("nicht mit automatisierten Mitteln");
  const decision = decisionMail(
    {
      from: smtp.from,
      to: "ada@example.com",
      locale: "de",
      measure: "listing_removed",
      facts: "Die Fotos stammen von einem anderen Angebot.",
      legalBasis: "AGB Abschnitt 12",
      basedOnReport: true,
      reference: notice,
    },
    "user",
  );
  expect(decision.text).toContain("Inserat entfernt");
  expect(decision.text).toContain("Die Fotos stammen von einem anderen Angebot.");
  expect(decision.text).toContain("beruht auf einer Meldung");
  expect(decision.text).toContain("nicht mit automatisierten Mitteln");
  expect(decision.text).toContain("AGB Abschnitt 12");
  expect(decision.text).toContain("sechs Monaten");
  expect(decision.text).toContain("support@emporobot.com");
  expect(decision.text).toContain("Artikel 17");
  expect(decision.text).toContain("Artikel 20");
  expect(decision.text).toContain("Artikel 21");
  expect(decision.text).not.toMatch(/Geschäftsführ/i);
});

test("the public form drops a honeypot and confirms a real notice without storing an address", async () => {
  const calls: { url: string; body: string }[] = [];
  const sent: EnquiryMail[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const body = String(init?.body ?? "");
    calls.push({ url, body });
    if (url.endsWith("/rpc/report_rate_pepper")) return json("pepper-value");
    if (url.endsWith("/rpc/submit_public_content_report")) {
      expect(body).not.toContain("203.0.113.8");
      expect(body).toContain("p_rate_hash");
      return json(report);
    }
    if (url.includes("/content_reports")) return json([]);
    return json(null, 404);
  };
  const honeypot = await handlePublicReport(request({ company_website: "https://spam.example" }), {
    origins: new Set([origin]),
    config,
    fetchImpl,
    smtp,
    sendMail: async (mail) => {
      sent.push(mail);
    },
  });
  expect(honeypot.status).toBe(200);
  expect(calls).toEqual([]);
  expect(sent).toEqual([]);

  const accepted = await handlePublicReport(
    request({
      content_ref: `https://emporobot.com/de/angebot/?slug=${listing}`,
      category: "other",
      statement: "Der Inhalt ist irreführend.",
      name: "Ada Beispiel",
      email: "ada@example.com",
      good_faith: true,
      locale: "de",
      company_website: "",
    }),
    {
      origins: new Set([origin]),
      config,
      fetchImpl,
      smtp,
      sendMail: async (mail) => {
        sent.push(mail);
      },
    },
  );
  expect(accepted.status).toBe(200);
  const payload = (await accepted.json()) as { reference: string; mailed: boolean };
  expect(payload.reference).toBe(report);
  expect(payload.mailed).toBe(true);
  expect(sent[0]?.to).toBe("ada@example.com");
  expect(sent[0]?.text).toContain(report);
  expect(publicReportIssues({ contentRef: "", category: "", statement: "", name: "", email: "", goodFaith: false, companyWebsite: "" }).contentRef).toBe("missing");
});

test("a signed-in report receives an acknowledgement and a decision mails both sides", async () => {
  const sent: EnquiryMail[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (url.endsWith("/auth/v1/user")) return json({ id: user });
    if (url.includes("/rpc/is_admin")) return new Response("false", { status: 200 });
    if (url.includes("/content_reports") && method === "GET") {
      return json([{ reporter_user_id: user, reporter_email: "ada@example.com", reporter_locale: "de", ack_sent_at: null }]);
    }
    if (url.includes("/content_reports") && method === "PATCH") return json([{ id: report }]);
    if (url.includes("/moderation_notices") && method === "GET") {
      return json([
        {
          id: notice,
          measure: "account_suspended",
          facts: "Wiederholte verbotene Angebote.",
          legal_basis: "AGB Abschnitt 16",
          based_on_report: true,
          report_id: report,
          affected_user_id: user,
          listing_id: listing,
          reporter_notified_at: null,
          user_notified_at: null,
        },
      ]);
    }
    if (url.includes("/content_reports?select=reporter_email")) {
      return json([{ reporter_email: "ada@example.com", reporter_locale: "en" }]);
    }
    if (url.includes("/auth/v1/admin/users/")) return json({ email: "seller@example.com" });
    if (url.includes("/profiles")) return json([{ locale: "de" }]);
    if (url.includes("/moderation_notices") && method === "PATCH") return json([]);
    return json(null, 404);
  };
  const ack = await handleReportAck(request({ report_id: report }, "Bearer token"), {
    origins: new Set([origin]),
    config,
    fetchImpl,
    smtp,
    sendMail: async (mail) => {
      sent.push(mail);
    },
  });
  expect((await ack.json()) as { sent: boolean }).toEqual({ sent: true });

  const adminFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: "55555555-5555-4555-8555-555555555555" });
    if (url.includes("/rpc/is_admin") && String(init?.headers && (init.headers as Record<string, string>).authorization).includes("token")) {
      return new Response("true", { status: 200 });
    }
    return fetchImpl(input, init);
  };
  const decision = await handleModerationNotice(request({ listing_id: listing }, "Bearer token"), {
    origins: new Set([origin]),
    config,
    fetchImpl: adminFetch,
    smtp,
    sendMail: async (mail) => {
      sent.push(mail);
    },
  });
  expect(decision.status).toBe(200);
  const bodies = sent.map((mail) => mail.text).join("\n");
  expect(bodies).toContain("Konto gesperrt");
  expect(sent.some((mail) => mail.to === "seller@example.com")).toBe(true);
  expect(sent.some((mail) => mail.to === "ada@example.com")).toBe(true);
});

test("a long statement uses the report body limit, not the analytics limit", async () => {
  expect(MAX_BODY_BYTES).toBe(2048);
  expect(PUBLIC_REPORT_BODY_BYTES).toBeGreaterThanOrEqual(16 * 1024);
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith("/rpc/report_rate_pepper")) return json("pepper-value");
    if (url.endsWith("/rpc/submit_public_content_report")) return json(report);
    return json([]);
  };
  const deps = {
    origins: new Set([origin]),
    config,
    fetchImpl,
    smtp,
    sendMail: async () => undefined,
  };
  const accepted = await handlePublicReport(
    request({
      content_ref: "https://emporobot.com/de/hilfe/",
      category: "other",
      statement: "x".repeat(4000),
      name: "Ada Beispiel",
      email: "ada@example.com",
      good_faith: true,
      locale: "de",
    }),
    deps,
  );
  expect(accepted.status).toBe(200);
  const oversized = await handlePublicReport(
    new Request("https://emporobot.com/functions/v1/report", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ statement: "x".repeat(20_000) }),
    }),
    { ...deps, fetchImpl: async () => { throw new Error("should not call"); } },
  );
  expect(oversized.status).toBe(400);
  expect(calls.some((url) => url.includes("submit_public_content_report"))).toBe(true);
});

test("the report rate hash ignores spoofable headers and requires json", async () => {
  const hashes: string[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/rpc/report_rate_pepper")) return json("pepper-value");
    if (url.endsWith("/rpc/submit_public_content_report")) {
      hashes.push(String(JSON.parse(String(init?.body ?? "{}")).p_rate_hash));
      return json(report);
    }
    return json([]);
  };
  const deps = {
    origins: new Set([origin]),
    config,
    fetchImpl,
    smtp,
    sendMail: async () => undefined,
  };
  const payload = {
    content_ref: "https://emporobot.com/de/hilfe/",
    category: "child_sexual_abuse",
    statement: "Hinweis ohne Namen.",
    good_faith: true,
    locale: "de",
  };
  async function post(headers: Record<string, string>) {
    return handlePublicReport(
      new Request("https://emporobot.com/functions/v1/report", {
        method: "POST",
        headers: { origin, "content-type": "application/json", ...headers },
        body: JSON.stringify(payload),
      }),
      deps,
    );
  }
  expect((await post({ "cf-connecting-ip": "198.51.100.1", "x-forwarded-for": "198.51.100.1", "x-real-ip": "203.0.113.9" })).status).toBe(200);
  expect((await post({ "cf-connecting-ip": "198.51.100.2", "x-forwarded-for": "198.51.100.8, 198.51.100.2", "x-real-ip": "203.0.113.9" })).status).toBe(200);
  expect((await post({ "cf-connecting-ip": "198.51.100.3", "x-forwarded-for": "198.51.100.3" })).status).toBe(200);
  expect((await post({ "x-real-ip": "203.0.113.10", "cf-connecting-ip": "198.51.100.4" })).status).toBe(200);
  expect(hashes[0]).toBe(hashes[1]);
  expect(hashes[0]).toBe(await sha256Hex("pepper-value|203.0.113.9"));
  expect(hashes[2]).toBe(await sha256Hex("pepper-value|none"));
  expect(hashes[3]).toBe(await sha256Hex("pepper-value|203.0.113.10"));
  expect(platformClientIp(new Headers({ "cf-connecting-ip": "198.51.100.1", "x-forwarded-for": "198.51.100.1" }))).toBeNull();
  const wrongType = await handlePublicReport(
    new Request("https://emporobot.com/functions/v1/report", {
      method: "POST",
      headers: { origin, "content-type": "text/plain" },
      body: JSON.stringify(payload),
    }),
    deps,
  );
  expect(wrongType.status).toBe(415);
});

function request(body: unknown, authorization?: string) {
  return new Request("https://emporobot.com/functions/v1/report", {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.8",
      ...(authorization ? { authorization } : {}),
    },
    body: JSON.stringify(body),
  });
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}
