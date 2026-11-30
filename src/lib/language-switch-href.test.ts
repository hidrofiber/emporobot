import { expect, test } from "vitest";
import { languageSwitchHref } from "@/lib/language-switch-href";

test("404 language switch goes to the locale home, including after hydration", () => {
  expect(languageSwitchHref("/_not-found", false)).toBe("/");
  expect(languageSwitchHref("/gibt-es-nicht", true)).toBe("/");
  expect(languageSwitchHref("/en/gibt-es-nicht", true)).toBe("/");
  expect(languageSwitchHref("/impressum", false)).toBe("/impressum");
  expect(languageSwitchHref("/datenschutz", false)).toBe("/datenschutz");
  expect(languageSwitchHref("/suche", false, "q=Drohne&kategorie=drone")).toBe("/suche?q=Drohne&kategorie=drone");
  expect(languageSwitchHref("/suche", false, "?seite=2")).toBe("/suche?seite=2");
  expect(languageSwitchHref("/gibt-es-nicht", true, "q=Drohne")).toBe("/");
});
