import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { allowedOriginSet } from "../analytics/origin";
import { CONSENT_VERSION, CONSENT_TEXT, consentTextSha256 } from "./consent";
import { FROM_ADDRESS, GLOBAL_MAILS_PER_HOUR } from "./constants";
import { createMemoryWaitlist } from "./memory-store";
import { doiEnabled, smtpSettings } from "./flags";
import { handleConfirm } from "./handle-confirm";
import { handleSignup, type SignupDeps } from "./handle-signup";
import { handleUnsubscribe } from "./handle-unsubscribe";
import type { OutboundMail } from "./mail";
import { createToken, tokenHash } from "./tokens";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";

const NOW = new Date("2026-11-30T12:00:00.000Z");
const ORIGIN = "https://emporobot.com";

test("the stored consent text matches the checkbox in both languages", async () => {
  expect(`${de.waitlist.consentBefore} ${de.waitlist.privacyLink}.`).toBe(CONSENT_TEXT.de);
  expect(`${en.waitlist.consentBefore} ${en.waitlist.privacyLink}.`).toBe(CONSENT_TEXT.en);
  expect(await consentTextSha256("de")).toMatch(/^[0-9a-f]{64}$/);
  expect(await consentTextSha256("de")).not.toBe(await consentTextSha256("en"));
});

test("feature flags stay off until they are exactly 1", () => {
  const empty = () => undefined;
  expect(doiEnabled(empty)).toBe(false);
  expect(smtpSettings(empty)).toBeNull();
  expect(smtpSettings((name) => (name === "WAITLIST_DOI_ENABLED" ? "1" : undefined))).toBeNull();
  expect(
    smtpSettings((name) => {
      const values: Record<string, string> = {
        WAITLIST_SMTP_ENABLED: "1",
        SMTP_HOST: "smtp.ionos.de",
        SMTP_PORT: "587",
        SMTP_USER: "support@emporobot.com",
        SMTP_PASS: "test-pass",
        SITE_URL: "https://emporobot.com",
      };
      return values[name];
    }),
  ).toBeNull();
  expect(
    smtpSettings((name) => {
      const values: Record<string, string> = {
        WAITLIST_SMTP_ENABLED: "1",
        SMTP_HOST: "smtp.resend.com",
        SMTP_PORT: "465",
        SMTP_USER: "support@emporobot.com",
        SMTP_PASS: "test-pass",
        SITE_URL: "https://emporobot.com",
      };
      return values[name];
    }),
  ).toBeNull();
  const ready = smtpSettings((name) => {
    const values: Record<string, string> = {
      WAITLIST_SMTP_ENABLED: "1",
      SMTP_HOST: "smtp.ionos.de",
      SMTP_PORT: "465",
      SMTP_USER: "support@emporobot.com",
      SMTP_PASS: "test-pass",
      SITE_URL: "https://emporobot.com/",
    };
    return values[name];
  });
  expect(ready).toMatchObject({ host: "smtp.ionos.de", port: 465, from: FROM_ADDRESS, siteUrl: "https://emporobot.com" });
});

test("a disabled signup stores nothing and sends nothing", async () => {
  const harness = createHarness({ doiEnabled: false, mailReady: false });
  const response = await handleSignup(post(await signupBody()), harness.deps);
  expect(response.status).toBe(503);
  expect(harness.sent).toEqual([]);
  expect(harness.store.rows()).toEqual([]);
});

test("a honeypot signup is a neutral success and touches neither store nor mail", async () => {
  const harness = createHarness();
  const body = await signupBody();
  const response = await handleSignup(post({ ...body, company_url: "https://spam.example" }), harness.deps);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
  expect(harness.sent).toEqual([]);
  expect(harness.store.rows()).toEqual([]);
});

test("signup rejects a bad email, locale, consent or text hash", async () => {
  const harness = createHarness();
  const body = await signupBody();
  const cases = [
    { ...body, email: "not-an-email" },
    { ...body, locale: "fr" },
    { ...body, consent_accepted: "true" },
    { ...body, consent_version: "1999-01-01" },
    { ...body, consent_text_sha256: "a".repeat(64) },
  ];
  for (const item of cases) {
    const response = await handleSignup(post(item), harness.deps);
    expect(response.status, JSON.stringify(item)).toBe(400);
  }
  expect(harness.sent).toEqual([]);
  expect(harness.store.rows()).toEqual([]);
  expect(CONSENT_VERSION).toBe("2026-11-30");
});

test("a signup stores only token hashes and mails the plaintext links", async () => {
  const confirm = createToken();
  const unsubscribe = createToken();
  const harness = createHarness({ tokens: () => ({ confirm, unsubscribe }) });
  const response = await handleSignup(post(await signupBody("en", "Ada@Example.com")), harness.deps);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
  const row = harness.store.rows()[0];
  expect(row?.email).toBe("ada@example.com");
  expect(row?.locale).toBe("en");
  expect(row?.consentVersion).toBe(CONSENT_VERSION);
  expect(row?.consentTextSha256).toBe(await consentTextSha256("en"));
  expect(row?.confirmTokenHash).toBe(await tokenHash(confirm));
  expect(row?.unsubscribeTokenHash).toBe(await tokenHash(unsubscribe));
  expect(row?.confirmTokenExpiresAt).toBe("2026-12-02T12:00:00.000Z");
  const stored = JSON.stringify(row);
  expect(stored).not.toContain(confirm);
  expect(stored).not.toContain(unsubscribe);
  expect(harness.sent).toHaveLength(1);
  expect(harness.sent[0]?.from).toBe(FROM_ADDRESS);
  expect(harness.sent[0]?.to).toBe("ada@example.com");
  expect(harness.sent[0]?.text).toContain(`https://emporobot.com/en/waitlist/confirm/?token=${confirm}`);
  expect(harness.sent[0]?.text).toContain(`https://emporobot.com/en/waitlist/unsubscribe/?token=${unsubscribe}`);
});

test("the same address is not mailed again inside 24 hours", async () => {
  const harness = createHarness();
  const body = await signupBody();
  expect((await handleSignup(post(body), harness.deps)).status).toBe(200);
  harness.deps.now = () => new Date(NOW.getTime() + 60 * 60 * 1000);
  const second = await handleSignup(post(body), harness.deps);
  expect(second.status).toBe(200);
  expect(await second.json()).toEqual({ ok: true });
  expect(harness.sent).toHaveLength(1);
  expect(harness.store.rows()).toHaveLength(1);
});

test("the global hourly mail cap sends nothing more", async () => {
  const harness = createHarness();
  for (let index = 0; index < GLOBAL_MAILS_PER_HOUR; index += 1) {
    const response = await handleSignup(post(await signupBody("de", `person${index}@example.com`)), harness.deps);
    expect(response.status).toBe(200);
  }
  const blocked = await handleSignup(post(await signupBody("de", "overflow@example.com")), harness.deps);
  expect(blocked.status).toBe(503);
  expect(await blocked.text()).not.toContain("overflow@example.com");
  expect(harness.sent).toHaveLength(GLOBAL_MAILS_PER_HOUR);
  expect(harness.store.rows().some((row) => row.email === "overflow@example.com")).toBe(false);
});

test("a confirmed address gets the same response as a new one and no second mail", async () => {
  const harness = createHarness();
  const first = await handleSignup(post(await signupBody("de", "ada@example.com")), harness.deps);
  const row = harness.store.rows()[0];
  expect(row?.confirmTokenHash).toBeTruthy();
  expect(await harness.store.confirmByHash(row!.confirmTokenHash!, NOW.toISOString())).toBe(true);
  const sentBefore = harness.sent.length;
  const repeat = await handleSignup(post(await signupBody("de", "ada@example.com")), harness.deps);
  const fresh = await handleSignup(post(await signupBody("de", "bea@example.com")), harness.deps);
  const repeatText = await repeat.text();
  const freshText = await fresh.text();
  expect(repeat.status).toBe(fresh.status);
  expect(repeatText).toBe(freshText);
  expect(repeatText).toBe(JSON.stringify({ ok: true }));
  expect(repeatText).not.toContain("@");
  expect(await first.json()).toEqual({ ok: true });
  expect(harness.sent).toHaveLength(sentBefore + 1);
  expect(harness.sent.at(-1)?.to).toBe("bea@example.com");
});

test("mail failure clears the token and does not look like success", async () => {
  const harness = createHarness({ failSend: true });
  const response = await handleSignup(post(await signupBody()), harness.deps);
  expect(response.status).toBe(503);
  const row = harness.store.rows()[0];
  expect(row?.confirmTokenHash).toBeNull();
  expect(row?.confirmSentAt).toBeNull();
  expect(row?.unsubscribeTokenHash).toBeNull();
});

test("confirm accepts a token once and rejects it after 48 hours", async () => {
  const harness = createHarness();
  const token = createToken();
  const hash = await tokenHash(token);
  await harness.store.upsertPending(await pendingRow("ada@example.com", hash, "2026-12-02T12:00:00.000Z"));
  const ok = await handleConfirm(tokenPost(token), confirmDeps(harness));
  expect(ok.status).toBe(200);
  expect(await ok.json()).toEqual({ ok: true });
  expect(harness.store.rows()[0]?.status).toBe("confirmed");
  expect(harness.store.rows()[0]?.confirmTokenHash).toBeNull();
  const again = await handleConfirm(tokenPost(token), confirmDeps(harness));
  expect(again.status).toBe(200);
  expect(await again.json()).toEqual({ ok: false });

  const expired = createToken();
  await harness.store.upsertPending(await pendingRow("old@example.com", await tokenHash(expired), "2026-11-30T11:00:00.000Z"));
  const late = await handleConfirm(tokenPost(expired), confirmDeps(harness));
  const unknown = await handleConfirm(tokenPost(createToken()), confirmDeps(harness));
  expect(late.status).toBe(unknown.status);
  expect(await late.json()).toEqual({ ok: false });
  expect(await unknown.json()).toEqual({ ok: false });
  expect(harness.store.rows().find((row) => row.email === "old@example.com")?.status).toBe("pending");
});

test("unsubscribe deletes the row and answers the same way when it is already gone", async () => {
  const harness = createHarness();
  const token = createToken();
  await harness.store.upsertPending(await pendingRow("ada@example.com", await tokenHash(createToken()), "2026-12-02T12:00:00.000Z", token));
  const first = await handleUnsubscribe(tokenPost(token), { origins: harness.deps.origins, doiEnabled: true, store: harness.store });
  expect(first.status).toBe(200);
  expect(await first.json()).toEqual({ ok: true });
  expect(harness.store.rows()).toEqual([]);
  const second = await handleUnsubscribe(tokenPost(token), { origins: harness.deps.origins, doiEnabled: true, store: harness.store });
  expect(second.status).toBe(200);
  expect(await second.json()).toEqual({ ok: true });
});

test("the edge entrypoints name the handlers and carry no keys", () => {
  const config = readFileSync("supabase/config.toml", "utf8");
  expect(config).toContain("[functions.waitlist-signup]\nverify_jwt = false");
  expect(config).toContain("[functions.waitlist-confirm]\nverify_jwt = false");
  expect(config).toContain("[functions.waitlist-unsubscribe]\nverify_jwt = false");
  for (const name of ["waitlist-signup", "waitlist-confirm", "waitlist-unsubscribe"]) {
    const source = readFileSync(`supabase/functions/${name}/index.ts`, "utf8");
    expect(source).not.toMatch(/sb_secret_|eyJ[A-Za-z0-9_-]{20,}|SMTP_PASS\s*=\s*["']/);
    expect(source).toContain(name === "waitlist-signup" ? "handleSignup" : name === "waitlist-confirm" ? "handleConfirm" : "handleUnsubscribe");
  }
  expect(readFileSync("supabase/functions/waitlist-signup/index.ts", "utf8")).toContain("port !== 465");
});

function createHarness(options?: {
  doiEnabled?: boolean;
  mailReady?: boolean;
  failSend?: boolean;
  tokens?: () => { confirm: string; unsubscribe: string };
}) {
  const store = createMemoryWaitlist();
  const sent: OutboundMail[] = [];
  const now = NOW;
  const deps: SignupDeps = {
    now: () => now,
    origins: allowedOriginSet(undefined),
    doiEnabled: options?.doiEnabled ?? true,
    mailReady: options?.mailReady ?? true,
    siteUrl: "https://emporobot.com",
    from: FROM_ADDRESS,
    store,
    send: async (mail) => {
      if (options?.failSend) throw new Error("smtp_down");
      sent.push(mail);
    },
    tokens: options?.tokens,
  };
  return {
    store,
    sent,
    deps,
  };
}

function confirmDeps(harness: { store: SignupDeps["store"]; deps: SignupDeps }) {
  return {
    now: harness.deps.now,
    origins: harness.deps.origins,
    doiEnabled: true,
    store: harness.store,
  };
}

async function pendingRow(email: string, confirmHash: string, expiresAt: string, unsubscribeToken = createToken()) {
  return {
    email,
    locale: "de" as const,
    consentVersion: CONSENT_VERSION,
    consentTextSha256: await consentTextSha256("de"),
    consentAt: NOW.toISOString(),
    confirmTokenHash: confirmHash,
    confirmTokenExpiresAt: expiresAt,
    confirmSentAt: NOW.toISOString(),
    unsubscribeTokenHash: await tokenHash(unsubscribeToken),
    source: "web",
  };
}

async function signupBody(locale: "de" | "en" = "de", email = "ada@example.com") {
  return {
    email,
    locale,
    consent_accepted: true as const,
    consent_version: CONSENT_VERSION,
    consent_text_sha256: await consentTextSha256(locale),
    company_url: "",
    source: "web" as const,
  };
}

function post(body: unknown) {
  return new Request("https://emporobot.com/functions/v1/waitlist-signup", {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function tokenPost(token: string) {
  return new Request("https://emporobot.com/functions/v1/waitlist-confirm", {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ token }),
  });
}
