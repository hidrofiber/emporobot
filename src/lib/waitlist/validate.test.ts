import { describe, expect, test } from "vitest";
import { validateWaitlist } from "./validate";

const valid = {
  email: "Ada@Emporobot.com",
  role: "kaeufer",
  consent: true,
  locale: "en",
};

describe("validateWaitlist", () => {
  test("accepts a minimal signup and normalizes the email", () => {
    const result = validateWaitlist(valid);
    expect(result).toEqual({
      ok: true,
      spam: false,
      value: { email: "ada@emporobot.com", role: "kaeufer", locale: "en", consent: true },
    });
  });

  test("accepts buyer, seller and both", () => {
    for (const role of ["kaeufer", "verkaeufer", "beides"] as const) {
      const result = validateWaitlist({ ...valid, role });
      expect(result.ok && !result.spam && result.value.role).toBe(role);
    }
  });

  test("requires a role", () => {
    const result = validateWaitlist({ ...valid, role: "" });
    expect(result).toMatchObject({ ok: false, errors: { role: "invalid_role" } });
  });

  test("rejects a missing or invalid email", () => {
    expect(validateWaitlist({ consent: true }).ok).toBe(false);
    const result = validateWaitlist({ ...valid, email: "not-an-email" });
    expect(result).toMatchObject({ ok: false, errors: { email: "invalid_email" } });
  });

  test("rejects a missing consent", () => {
    const result = validateWaitlist({ email: "ada@emporobot.com" });
    expect(result).toMatchObject({ ok: false, errors: { consent: "consent_required" } });
  });

  test("accepts the consent values a form and a JSON client send", () => {
    for (const consent of [true, "true", "on", "1"]) {
      expect(validateWaitlist({ ...valid, consent }).ok).toBe(true);
    }
  });

  test("rejects an unknown role", () => {
    const result = validateWaitlist({ ...valid, role: "admin" });
    expect(result).toMatchObject({ ok: false, errors: { role: "invalid_role" } });
  });

  test("flags a filled honeypot as spam without field errors", () => {
    expect(validateWaitlist({ ...valid, company_url: "https://spam.example" })).toEqual({
      ok: true,
      spam: true,
    });
  });

  test("ignores an empty honeypot", () => {
    const result = validateWaitlist({ ...valid, company_url: "   " });
    expect(result.ok && !result.spam).toBe(true);
  });

  test("falls back to German when the locale is missing or unknown", () => {
    const missing = validateWaitlist({ email: "ada@emporobot.com", role: "beides", consent: true });
    const unknown = validateWaitlist({ ...valid, locale: "fr" });
    expect(missing.ok && !missing.spam && missing.value.locale).toBe("de");
    expect(unknown.ok && !unknown.spam && unknown.value.locale).toBe("de");
  });

  test("rejects a body that is not an object", () => {
    expect(validateWaitlist(null)).toMatchObject({ ok: false, errors: { form: "invalid_body" } });
  });
});
