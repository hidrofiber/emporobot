import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { isWaitlistDoiEnabled, localeHome, postWaitlistSignup, postWaitlistToken, type SignupPayload } from "./client";

function restore(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

const payload: SignupPayload = {
  email: "ada@example.com",
  locale: "de",
  consent_accepted: true,
  consent_version: "2026-11-30",
  consent_text_sha256: "ab".repeat(32),
  company_url: "",
  source: "web",
};

test("the no-arg path reads the literal public env", () => {
  const flag = process.env.NEXT_PUBLIC_WAITLIST_DOI_ENABLED;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.NEXT_PUBLIC_WAITLIST_DOI_ENABLED = "1";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  try {
    expect(isWaitlistDoiEnabled()).toBe(true);
  } finally {
    restore("NEXT_PUBLIC_WAITLIST_DOI_ENABLED", flag);
    restore("NEXT_PUBLIC_SUPABASE_URL", url);
  }
});

test("the public flag stays off unless it is exactly 1 and a URL is set", () => {
  expect(isWaitlistDoiEnabled({})).toBe(false);
  expect(isWaitlistDoiEnabled({ NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co" })).toBe(false);
  expect(isWaitlistDoiEnabled({ NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "1" })).toBe(false);
  expect(
    isWaitlistDoiEnabled({
      NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "1",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    }),
  ).toBe(true);
});

test("home links keep the Pages prefix and stay at the root on IONOS", () => {
  expect(localeHome("de", "")).toBe("/de/");
  expect(localeHome("en", "/emporobot")).toBe("/emporobot/en/");
});

test("a disabled signup does not call the network", async () => {
  const fetchImpl = async () => {
    throw new Error("called");
  };
  await expect(postWaitlistSignup(payload, { env: {}, fetchImpl })).resolves.toBe("unavailable");
});

test("an enabled signup posts to the edge function and does not insert a table row", async () => {
  const calls: { url: string; body: string; apikey: string }[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      body: typeof init?.body === "string" ? init.body : "",
      apikey: headers.get("apikey") ?? "",
    });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const env = {
    NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "1",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co/",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_example",
  };
  await expect(postWaitlistSignup(payload, { env, fetchImpl })).resolves.toBe("ok");
  expect(calls[0]?.url).toBe("https://example.supabase.co/functions/v1/waitlist-signup");
  expect(calls[0]?.body).toContain("\"consent_accepted\":true");
  expect(calls[0]?.apikey).toBe("sb_publishable_example");
  expect(JSON.stringify(calls)).not.toContain("from(\"waitlist\")");
});

test("token pages stay quiet without a Supabase URL and post when one is set", async () => {
  await expect(postWaitlistToken("confirm", "abc", { env: {} })).resolves.toBe("unconfigured");
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    calls.push(String(input));
    return new Response(JSON.stringify({ ok: false }), { status: 200 });
  };
  const env = { NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co" };
  await expect(postWaitlistToken("confirm", "abc", { env, fetchImpl })).resolves.toBe("failed");
  await expect(postWaitlistToken("unsubscribe", "abc", { env, fetchImpl })).resolves.toBe("failed");
  expect(calls).toEqual([
    "https://example.supabase.co/functions/v1/waitlist-confirm",
    "https://example.supabase.co/functions/v1/waitlist-unsubscribe",
  ]);
});

test("waitlist client code reads NEXT_PUBLIC values as literals", () => {
  const files = [
    "src/lib/waitlist/client.ts",
    "src/components/waitlist-form.tsx",
    "src/components/waitlist-action.tsx",
  ];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    expect(source, file).not.toContain("?? process.env");
    expect(source, file).not.toMatch(/=\s*process\.env\b/);
    for (const line of source.split("\n")) {
      if (!line.includes("NEXT_PUBLIC_")) continue;
      expect(line, `${file}: ${line.trim()}`).toContain("process.env.NEXT_PUBLIC_");
    }
  }
  const client = readFileSync("src/lib/waitlist/client.ts", "utf8");
  expect(client).toContain(
    "env ? env.NEXT_PUBLIC_WAITLIST_DOI_ENABLED : process.env.NEXT_PUBLIC_WAITLIST_DOI_ENABLED",
  );
  expect(client).toContain("env ? env.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL");
  expect(client).toContain("env ? env.NEXT_PUBLIC_SUPABASE_ANON_KEY : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY");
});

test("browser code does not embed a service key or an SMTP password", () => {
  const files = [
    "src/lib/waitlist/client.ts",
    "src/components/waitlist-form.tsx",
    "src/components/waitlist-action.tsx",
    "src/app/(site)/[locale]/(public)/waitlist/confirm/page.tsx",
    "src/app/(site)/[locale]/(public)/waitlist/unsubscribe/page.tsx",
  ];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    expect(source, file).not.toMatch(/SERVICE_ROLE|service_role|sb_secret_|SMTP_PASS/);
    expect(source, file).not.toContain(".from(\"waitlist\")");
  }
  expect(readFileSync("src/components/waitlist-action.tsx", "utf8")).toContain("localeHome");
  expect(readFileSync("src/app/sitemap.ts", "utf8")).not.toContain("waitlist/confirm");
  expect(readFileSync("src/app/sitemap.ts", "utf8")).not.toContain("waitlist/unsubscribe");
  expect(readFileSync("src/app/(site)/[locale]/(public)/waitlist/confirm/page.tsx", "utf8")).toContain(
    "robots: { index: false, follow: false }",
  );
});
