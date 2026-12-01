import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { hasRecoveryLinkArtifacts, readRecoveryLink, recoveryCleanHref } from "./recovery";

test("a pkce code and a recovery hash are both recognized", () => {
  expect(readRecoveryLink("https://emporobot.com/de/passwort-zuruecksetzen/?code=abc")).toEqual({
    kind: "code",
    code: "abc",
  });
  expect(
    readRecoveryLink(
      "https://emporobot.com/en/passwort-zuruecksetzen/#access_token=tok&refresh_token=ref&type=recovery",
    ),
  ).toEqual({ kind: "hash", accessToken: "tok", refreshToken: "ref" });
  expect(readRecoveryLink("https://emporobot.com/de/passwort-zuruecksetzen/#access_token=tok&type=signup")).toEqual({
    kind: "none",
  });
});

test("the reset url drops the code, the recovery type and the hash", () => {
  expect(
    recoveryCleanHref("https://emporobot.com/emporobot/de/passwort-zuruecksetzen/?code=abc&type=recovery&next=1#access_token=tok"),
  ).toBe("/emporobot/de/passwort-zuruecksetzen/?next=1");
  expect(recoveryCleanHref("https://emporobot.com/en/passwort-zuruecksetzen/")).toBe("/en/passwort-zuruecksetzen/");
});

test("token_hash and incomplete hashes are removed even when the link is not usable", () => {
  const incomplete = "https://emporobot.com/de/passwort-zuruecksetzen/#access_token=abc";
  expect(readRecoveryLink(incomplete)).toEqual({ kind: "none" });
  expect(hasRecoveryLinkArtifacts(incomplete)).toBe(true);
  expect(recoveryCleanHref(incomplete)).toBe("/de/passwort-zuruecksetzen/");
  expect(recoveryCleanHref(incomplete)).not.toContain("abc");

  const queryHash = "https://emporobot.com/en/passwort-zuruecksetzen/?token_hash=query-hash&type=recovery&keep=1";
  expect(readRecoveryLink(queryHash)).toEqual({ kind: "none" });
  expect(hasRecoveryLinkArtifacts(queryHash)).toBe(true);
  expect(recoveryCleanHref(queryHash)).toBe("/en/passwort-zuruecksetzen/?keep=1");
  expect(recoveryCleanHref(queryHash)).not.toContain("query-hash");

  const hashToken = "https://emporobot.com/emporobot/de/passwort-zuruecksetzen/#token_hash=hash-value&type=invite";
  expect(hasRecoveryLinkArtifacts(hashToken)).toBe(true);
  expect(recoveryCleanHref(hashToken)).toBe("/emporobot/de/passwort-zuruecksetzen/");
  expect(recoveryCleanHref(hashToken)).not.toContain("hash-value");

  const full =
    "https://emporobot.com/de/passwort-zuruecksetzen/?code=query-secret&token_hash=hash-secret&type=recovery&error=access_denied&error_code=otp_expired&error_description=gone&keep=1#access_token=access-secret&refresh_token=refresh-secret&token_type=bearer&expires_in=3600&expires_at=1700000000&note=ok";
  const cleaned = recoveryCleanHref(full);
  expect(readRecoveryLink(full).kind).not.toBe("none");
  expect(cleaned).toBe("/de/passwort-zuruecksetzen/?keep=1#note=ok");
  for (const secret of ["query-secret", "hash-secret", "gone", "access-secret", "refresh-secret", "bearer", "3600"]) {
    expect(cleaned).not.toContain(secret);
  }
});

test("ordinary query parameters and anchors stay in the address", () => {
  expect(hasRecoveryLinkArtifacts("https://emporobot.com/de/passwort-zuruecksetzen/")).toBe(false);
  expect(hasRecoveryLinkArtifacts("https://emporobot.com/de/passwort-zuruecksetzen/?next=1#abschnitt")).toBe(false);
  expect(hasRecoveryLinkArtifacts("not a url")).toBe(false);
  expect(recoveryCleanHref("https://emporobot.com/de/passwort-zuruecksetzen/?next=1#abschnitt")).toBe(
    "/de/passwort-zuruecksetzen/?next=1#abschnitt",
  );
});

test("the off state strips auth parameters before rendering the unavailable view", () => {
  const form = readFileSync("src/components/auth/reset-password-form.tsx", "utf8");
  const body = form.slice(form.indexOf("export function ResetPasswordForm"), form.indexOf("function ResetFields"));
  const artifactsAt = body.indexOf("hasRecoveryLinkArtifacts(");
  const replaceAt = body.indexOf("window.history.replaceState");
  const returnAt = body.indexOf("if (!auth.enabled)");
  expect(artifactsAt).toBeGreaterThan(-1);
  expect(replaceAt).toBeGreaterThan(artifactsAt);
  expect(returnAt).toBeGreaterThan(replaceAt);
  expect(body.slice(0, returnAt)).not.toContain("getSupabaseBrowserClient");
  expect(body).toContain("auth-off");
  expect(body).toContain('t("unavailable")');
});
