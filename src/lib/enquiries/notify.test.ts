import { expect, test } from "vitest";
import { allowedOriginSet } from "@/lib/analytics/origin";
import {
  buildEnquiryMail,
  handleNotifyPurchaseRequest,
  smtpFromEnv,
  type EnquiryMail,
  type NotifyDeps,
} from "./notify";

const BUYER = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const SELLER = "11111111-1111-4111-8111-111111111111";
const LISTING = "44444444-4444-4444-8444-444444444444";
const REQUEST = "55555555-5555-4555-8555-555555555555";
const SELLER_EMAIL = "seller-secret@example.com";

const smtp = {
  host: "smtp.example.com",
  port: 465,
  user: "mailer",
  pass: "secret",
  from: "support@emporobot.com",
};

test("smtp is configured only when every value is present", () => {
  const read = (name: string) =>
    ({
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "465",
      SMTP_USER: "mailer",
      SMTP_PASS: "secret",
      SMTP_FROM: "support@emporobot.com",
    })[name];
  expect(smtpFromEnv(read)).toMatchObject({ host: "smtp.example.com", from: "support@emporobot.com" });
  expect(smtpFromEnv((name) => (name === "SMTP_FROM" ? "" : read(name)))).toBeNull();
  expect(smtpFromEnv((name) => (name === "SMTP_HOST" ? "bad\r\nhost" : read(name)))).toBeNull();
});

test("enquiry mail stays plaintext and strips header injection", () => {
  const mail = buildEnquiryMail({
    from: "support@emporobot.com",
    to: SELLER_EMAIL,
    locale: "de",
    title: "Cobot\r\nBcc: evil@example.com",
    buyerName: "Ada\r\nSubject: pwned",
    message: "Hallo\r\nBcc: evil@example.com",
  });
  expect(mail.subject).not.toMatch(/[\r\n]/);
  expect(mail.from).not.toMatch(/[\r\n]/);
  expect(mail.text).not.toMatch(/\r/);
  expect(mail.subject).toContain("Cobot");
  expect(mail.text).toContain("https://emporobot.com/de/konto/anfragen/");
  expect(mail.text).not.toContain("<script");
  const english = buildEnquiryMail({
    from: "support@emporobot.com",
    to: SELLER_EMAIL,
    locale: "en",
    title: "Cobot",
    buyerName: "Ada",
    message: "Hello",
  });
  expect(english.text).toContain("https://emporobot.com/en/konto/anfragen/");
});

test("notify rejects a missing or invalid token and a bad request id", async () => {
  const deps = fakeDeps();
  const missing = await handleNotifyPurchaseRequest(post(null, { request_id: REQUEST }), deps);
  expect(missing.status).toBe(401);
  const invalid = await handleNotifyPurchaseRequest(post("bad-token", { request_id: REQUEST }), deps);
  expect(invalid.status).toBe(401);
  const badId = await handleNotifyPurchaseRequest(post("good", { request_id: "nope" }), deps);
  expect(badId.status).toBe(400);
  expect(await badId.json()).toEqual({ error: "request_id" });
});

test("notify refuses a foreign request and a missing row", async () => {
  const foreign = await handleNotifyPurchaseRequest(post("good", { request_id: REQUEST }), fakeDeps({ buyerId: OTHER }));
  expect(foreign.status).toBe(403);
  expect(JSON.stringify(await foreign.json())).not.toContain(SELLER_EMAIL);
  const missing = await handleNotifyPurchaseRequest(post("good", { request_id: REQUEST }), fakeDeps({ missing: true }));
  expect(missing.status).toBe(404);
});

test("smtp that is not configured does not fail the enquiry and does not send", async () => {
  let sent = false;
  const response = await handleNotifyPurchaseRequest(
    post("good", { request_id: REQUEST }),
    fakeDeps({
      smtp: null,
      sendMail: async () => {
        sent = true;
      },
    }),
  );
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toEqual({ sent: false, reason: "smtp_not_configured" });
  expect(sent).toBe(false);
  expect(JSON.stringify(body)).not.toContain(SELLER_EMAIL);
});

test("a configured send returns sent true and the response hides the seller email", async () => {
  const sent: { mail: EnquiryMail | null } = { mail: null };
  const response = await handleNotifyPurchaseRequest(
    post("good", { request_id: REQUEST }),
    fakeDeps({
      buyerName: "Ada\r\nBcc: evil@example.com",
      title: "Cobot\r\nSubject: pwned",
      sendMail: async (next) => {
        sent.mail = next;
      },
    }),
  );
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toEqual({ sent: true });
  expect(JSON.stringify(body)).not.toContain(SELLER_EMAIL);
  expect(sent.mail?.to).toBe(SELLER_EMAIL);
  expect(sent.mail?.subject).not.toMatch(/[\r\n]/);
  expect(sent.mail?.text).not.toMatch(/\r/);
});

function post(token: string | null, body: unknown) {
  const headers = new Headers({ "content-type": "application/json", origin: "https://emporobot.com" });
  if (token) headers.set("authorization", `Bearer ${token}`);
  return new Request("https://emporobot.com/functions/v1/notify-purchase-request", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function fakeDeps(
  patch: {
    buyerId?: string;
    buyerName?: string;
    title?: string;
    missing?: boolean;
    smtp?: NotifyDeps["smtp"];
    sendMail?: NotifyDeps["sendMail"];
  } = {},
): NotifyDeps {
  const buyerId = patch.buyerId ?? BUYER;
  return {
    origins: allowedOriginSet(undefined),
    config: { url: "https://example.supabase.co", serviceRoleKey: "service-role-test" },
    smtp: patch.smtp === undefined ? smtp : patch.smtp,
    sendMail: patch.sendMail ?? (async () => undefined),
    fetchImpl: async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      if (url.endsWith("/auth/v1/user")) {
        const auth = headers.get("authorization") ?? "";
        if (auth !== "Bearer good") return json({ message: "bad" }, 401);
        return json({ id: BUYER });
      }
      expect(headers.get("authorization")).toBe("Bearer service-role-test");
      if (url.includes("/purchase_requests")) {
        if (patch.missing) return json([]);
        return json([
          {
            id: REQUEST,
            buyer_id: buyerId,
            buyer_name: patch.buyerName ?? "Bea",
            message: "Noch da?",
            listing_id: LISTING,
          },
        ]);
      }
      if (url.includes("/listings")) {
        return json([{ id: LISTING, title: patch.title ?? "Cobot", seller_id: SELLER }]);
      }
      if (url.includes("/admin/users/")) {
        return json({ id: SELLER, email: SELLER_EMAIL });
      }
      if (url.includes("/profiles")) return json([{ locale: "de" }]);
      return json({ error: "unexpected" }, 500);
    },
  };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
