import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  clearAuthLink,
  distributeOtp,
  isOnboardingLink,
  parseAuthLink,
  passwordErrorField,
  qrImageSrc,
  staffRoleFromRows,
  stripAuthLink,
  validateNewPassword,
} from "./onboarding";

test("invite and recovery links are recognized and stripped from the address", () => {
  const invite = "https://emporobot.com/de/admin/#access_token=tok-access&refresh_token=tok-refresh&token_type=bearer&type=invite";
  expect(parseAuthLink(invite)).toEqual({
    kind: "implicit",
    accessToken: "tok-access",
    refreshToken: "tok-refresh",
    type: "invite",
  });
  expect(stripAuthLink(invite)).toBe("/de/admin/");

  const recovery = "https://emporobot.com/en/admin/?access_token=tok-access&refresh_token=tok-refresh&type=recovery";
  expect(parseAuthLink(recovery)).toMatchObject({ kind: "implicit", type: "recovery" });
  expect(stripAuthLink(recovery)).toBe("/en/admin/");

  const pkceInvite = "https://emporobot.com/emporobot/de/admin/?code=pkce-code&type=invite&keep=1";
  expect(parseAuthLink(pkceInvite)).toEqual({ kind: "pkce", code: "pkce-code", type: "invite" });
  expect(stripAuthLink(pkceInvite)).toBe("/emporobot/de/admin/?keep=1");

  const pkceRecovery = "https://emporobot.com/en/admin/?code=pkce-code&type=recovery";
  expect(parseAuthLink(pkceRecovery)).toEqual({ kind: "pkce", code: "pkce-code", type: "recovery" });
  expect(stripAuthLink(pkceRecovery)).toBe("/en/admin/");

  const bare = "https://emporobot.com/de/admin/?code=bare-code";
  expect(parseAuthLink(bare)).toEqual({ kind: "pkce", code: "bare-code", type: null });
  expect(stripAuthLink(bare)).toBe("/de/admin/");
  expect(isOnboardingLink(null, false)).toBe(true);
  expect(isOnboardingLink("recovery", false)).toBe(true);
  expect(isOnboardingLink("magiclink", false)).toBe(false);
  expect(isOnboardingLink("magiclink", true)).toBe(true);

  const expired = "https://emporobot.com/de/admin/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";
  expect(parseAuthLink(expired)).toEqual({ kind: "error" });
  expect(stripAuthLink(expired)).toBe("/de/admin/");
  expect(parseAuthLink("https://emporobot.com/en/admin/?error=access_denied&error_description=expired")).toEqual({ kind: "error" });
  expect(parseAuthLink("https://emporobot.com/de/admin/")).toEqual({ kind: "none" });
  expect(parseAuthLink("not a url")).toEqual({ kind: "none" });

  let next = "";
  let state: unknown = "kept";
  clearAuthLink(
    {
      state: { n: 1 },
      replaceState: (data, _title, url) => {
        state = data;
        next = String(url);
      },
    },
    invite,
  );
  expect(state).toEqual({ n: 1 });
  expect(next).toBe("/de/admin/");
  expect(next).not.toContain("tok-access");
  expect(next).not.toContain("tok-refresh");
  expect(next).not.toContain("pkce-code");
});

test("password setup rejects short and mismatched values and focuses the right field", () => {
  expect(validateNewPassword("12345678901", "12345678901")).toBe("short");
  expect(validateNewPassword("123456789012", "123456789013")).toBe("mismatch");
  expect(validateNewPassword("123456789012", "123456789012")).toBeNull();
  expect(passwordErrorField("short")).toBe("password");
  expect(passwordErrorField("failed")).toBe("password");
  expect(passwordErrorField("mismatch")).toBe("confirm");
  expect(passwordErrorField(null)).toBeNull();
});

test("otp paste fills six digits and the qr source stays local", () => {
  expect(distributeOtp(["", "", "", "", "", ""], 0, "123456")).toEqual({
    values: ["1", "2", "3", "4", "5", "6"],
    focusIndex: 5,
  });
  expect(distributeOtp(["", "", "", "", "", ""], 0, "12 34-56")).toEqual({
    values: ["1", "2", "3", "4", "5", "6"],
    focusIndex: 5,
  });
  expect(distributeOtp(["", "", "", "", "", ""], 2, "9")).toEqual({
    values: ["", "", "9", "", "", ""],
    focusIndex: 3,
  });

  const svg = "data:image/svg+xml;utf-8,%3Csvg%3E%3C/svg%3E";
  expect(qrImageSrc(svg)).toBe(svg);
  expect(qrImageSrc("<svg xmlns='http://www.w3.org/2000/svg'></svg>")).toMatch(/^data:image\/svg\+xml/);
  expect(qrImageSrc("%3Csvg%3E%3C/svg%3E")).toBe("data:image/svg+xml;utf-8,%3Csvg%3E%3C/svg%3E");
  expect(qrImageSrc("https://example.invalid/qr")).toBeNull();
  expect(qrImageSrc("")).toBeNull();

  const app = readFileSync("src/components/admin/admin-app.tsx", "utf8");
  const body = app.slice(app.indexOf("function AdminApp"));
  const parseAt = body.indexOf("parseAuthLink(");
  const clearAt = body.indexOf("clearAuthLink(");
  const clientAt = body.indexOf("getSupabaseBrowserClient(");
  expect(parseAt).toBeGreaterThan(-1);
  expect(clearAt).toBeGreaterThan(parseAt);
  expect(clientAt).toBeGreaterThan(clearAt);
  expect(staffRoleFromRows([{ role: "admin" }, { role: "owner" }])).toBe("owner");
  expect(staffRoleFromRows([{ role: "admin" }])).toBe("admin");
  expect(staffRoleFromRows([{ role: "support" }])).toBe("none");
});
