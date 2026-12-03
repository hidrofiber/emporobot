import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import EntryPage from "@/app/(entry)/page";
import { routing } from "@/i18n/routing";
import { localeHref, localeRedirectScript, preferredLocale, rootFallbackLocale } from "./locale-preference";

test("prefers the first supported language and falls back to English", () => {
  expect(preferredLocale(["de-DE", "de"])).toBe("de");
  expect(preferredLocale(["de", "en"])).toBe("de");
  expect(preferredLocale(["en-GB", "en"])).toBe("en");
  expect(preferredLocale(["en", "de"])).toBe("en");
  expect(preferredLocale(["fr", "en-US", "de"])).toBe("en");
  expect(preferredLocale(["fr-FR", "fr"])).toBe("en");
  expect(preferredLocale(["ja"])).toBe("en");
  expect(preferredLocale(["zh-CN"])).toBe("en");
  expect(preferredLocale([])).toBe("en");
  expect(rootFallbackLocale).toBe("en");
  expect(routing.defaultLocale).toBe("de");
});

test("locale links are static paths, with the pages prefix when set", () => {
  expect(localeHref("de", "")).toBe("/de/");
  expect(localeHref("en", "/emporobot")).toBe("/emporobot/en/");
});

test("the root redirect script targets the same static routes", () => {
  const script = localeRedirectScript("/emporobot");
  expect(script).toContain('"/emporobot"');
  expect(script).toContain('["de","en"]');
  expect(script).toContain('fallback="en"');
  expect(script).not.toContain('fallback="de"');
  expect(script).toContain("location.replace");
});

test("the root page keeps both language links and refreshes to English without JavaScript", () => {
  const html = renderToStaticMarkup(createElement(EntryPage));
  expect(html).toContain(`href="${localeHref("de")}"`);
  expect(html).toContain(`href="${localeHref("en")}"`);
  expect(html).toContain(`http-equiv="refresh" content="0; url=${localeHref("en")}"`);
  expect(html).not.toContain(`url=${localeHref("de")}`);
});
