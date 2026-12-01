import { expect, test } from "vitest";
import { authCallbackUrl, authPageUrl, safeNextPath } from "./redirect";

test("the oauth return url uses the current origin and the base path", () => {
  expect(authCallbackUrl("de", { origin: "http://localhost:3000", basePath: "" })).toBe(
    "http://localhost:3000/de/auth/callback/",
  );
  expect(authCallbackUrl("en", { origin: "http://127.0.0.1:3847", basePath: "" })).toBe(
    "http://127.0.0.1:3847/en/auth/callback/",
  );
  expect(
    authCallbackUrl("de", { origin: "https://hidrofiber.github.io", basePath: "/emporobot" }),
  ).toBe("https://hidrofiber.github.io/emporobot/de/auth/callback/");
});

test("next stays on local account and listing paths", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  expect(safeNextPath("/konto/")).toBe("/konto/");
  expect(safeNextPath("/de/konto/anfragen/")).toBe("/konto/anfragen/");
  expect(safeNextPath("/en/konto/daten")).toBe("/konto/daten/");
  expect(safeNextPath(`/inserat/?entwurf=${id}`)).toBe(`/inserat/?entwurf=${id}`);
  expect(safeNextPath(`/de/inserat/?bearbeiten=${id}`)).toBe(`/inserat/?bearbeiten=${id}`);
  expect(safeNextPath("https://evil.example/de/konto/")).toBeNull();
  expect(safeNextPath("//evil.example")).toBeNull();
  expect(safeNextPath("/konto/../../etc")).toBeNull();
  expect(safeNextPath("/\\evil")).toBeNull();
  expect(safeNextPath(`/inserat/?next=${id}`)).toBeNull();
  expect(safeNextPath(`/angebot/?slug=${id}`)).toBe(`/angebot/?slug=${id}`);
  expect(safeNextPath(`/de/angebot/?slug=${id.toUpperCase()}`)).toBe(`/angebot/?slug=${id}`);
  expect(safeNextPath("/en/angebot/?slug=not-a-listing")).toBeNull();
  expect(safeNextPath(`/angebot/?slug=${id}&next=https://evil.example`)).toBeNull();
  expect(safeNextPath("https://evil.example/angebot/?slug=" + id)).toBeNull();
});

test("password reset keeps the shared slug in both locales", () => {
  expect(authPageUrl("de", "passwort-zuruecksetzen", { origin: "https://emporobot.com", basePath: "" })).toBe(
    "https://emporobot.com/de/passwort-zuruecksetzen/",
  );
  expect(authPageUrl("en", "passwort-zuruecksetzen", { origin: "https://hidrofiber.github.io", basePath: "/emporobot" })).toBe(
    "https://hidrofiber.github.io/emporobot/en/passwort-zuruecksetzen/",
  );
});
