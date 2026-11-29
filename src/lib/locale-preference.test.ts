import { expect, test } from "vitest";
import { localeHref, localeRedirectScript, preferredLocale } from "./locale-preference";

test("prefers the first supported language and falls back to German", () => {
  expect(preferredLocale(["de-DE", "de"])).toBe("de");
  expect(preferredLocale(["en-GB", "en"])).toBe("en");
  expect(preferredLocale(["fr-FR", "fr"])).toBe("de");
  expect(preferredLocale(["fr", "en-US", "de"])).toBe("en");
  expect(preferredLocale([])).toBe("de");
});

test("locale links are static paths, with the pages prefix when set", () => {
  expect(localeHref("de", "")).toBe("/de/");
  expect(localeHref("en", "/emporobot")).toBe("/emporobot/en/");
});

test("the root redirect script targets the same static routes", () => {
  const script = localeRedirectScript("/emporobot");
  expect(script).toContain('"/emporobot"');
  expect(script).toContain('["de","en"]');
  expect(script).toContain('"de"');
  expect(script).toContain("location.replace");
});
