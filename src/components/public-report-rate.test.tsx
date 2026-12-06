import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ReportRateAlert } from "./public-report-form";

test("the rate-limit notice names support and uses du", () => {
  const de = renderToStaticMarkup(createElement(ReportRateAlert, { locale: "de" }));
  expect(de).toContain("schreib an");
  expect(de).toContain('href="mailto:support@emporobot.com"');
  expect(de).toContain(">support@emporobot.com<");
  expect(de).not.toMatch(/\b(Sie|Ihnen|Ihr)\b/);
  const en = renderToStaticMarkup(createElement(ReportRateAlert, { locale: "en" }));
  expect(en).toContain("Please try again later or email");
  expect(en).toContain('href="mailto:support@emporobot.com"');
});
