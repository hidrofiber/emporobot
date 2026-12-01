import { expect, test } from "vitest";
import { readRecoveryLink, recoveryCleanHref } from "./recovery";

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
