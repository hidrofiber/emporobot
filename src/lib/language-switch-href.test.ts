import { expect, test } from "vitest";
import { languageSwitchHref } from "@/lib/language-switch-href";

test("404 language switch goes to the locale home, including after hydration", () => {
  expect(languageSwitchHref("/_not-found", false)).toBe("/");
  expect(languageSwitchHref("/gibt-es-nicht", true)).toBe("/");
  expect(languageSwitchHref("/en/gibt-es-nicht", true)).toBe("/");
  expect(languageSwitchHref("/impressum", false)).toBe("/impressum");
  expect(languageSwitchHref("/datenschutz", false)).toBe("/datenschutz");
});
