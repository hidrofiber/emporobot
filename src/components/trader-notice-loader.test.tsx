import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { TraderNoticeState } from "@/components/trader-notice-loader";
import type { TraderNotice } from "@/lib/traders/fields";

const notice: TraderNotice = {
  legalName: "Kraftwerk Automation GmbH",
  legalForm: "GmbH",
  street: "Hafenstraße 4",
  postalCode: "20457",
  city: "Hamburg",
  countryCode: "DE",
  email: "handel@kraftwerk.test",
  phone: "+4940123",
  registerName: "Handelsregister",
  registerNumber: "HRB 1",
  vatId: "DE123",
  manufacturerName: "",
  manufacturerAddress: "",
  manufacturerContact: "",
  manufacturerInEu: null,
  euResponsibleName: "",
  euResponsibleAddress: "",
  euResponsibleContact: "",
  productIdentifier: "",
  safetyWarnings: "",
  weeeRegistration: "",
  lucidNumber: "",
};

test("trader details on a static listing have a loading state, an error state and the public notice", () => {
  const loading = renderToStaticMarkup(createElement(TraderNoticeState, { locale: "de", phase: "loading", notice: null }));
  expect(loading).toContain("Händlerangaben werden geladen.");
  const error = renderToStaticMarkup(createElement(TraderNoticeState, { locale: "en", phase: "error", notice: null }));
  expect(error).toContain('role="alert"');
  expect(error).toContain("The seller details could not be loaded.");
  const ready = renderToStaticMarkup(createElement(TraderNoticeState, { locale: "de", phase: "ready", notice }));
  expect(ready).toContain("Kraftwerk Automation GmbH");
  expect(ready).toContain("Hafenstraße 4");
  expect(ready).toContain("Anbieter");
  const empty = renderToStaticMarkup(createElement(TraderNoticeState, { locale: "de", phase: "ready", notice: null }));
  expect(empty).toBe("");
  const loader = readFileSync("src/components/trader-notice-loader.tsx", "utf8");
  expect(loader).toContain("get_public_trader_notice");
  expect(loader).toContain("TraderNoticeState");
});
