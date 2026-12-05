import { expect, test } from "vitest";
import { emptyProductSafety, emptyTraderProfile, safetyIssues, traderComplete, traderIssues } from "./fields";

test("trader profiles and product safety stay incomplete until the required fields are present", () => {
  expect(traderComplete(emptyTraderProfile())).toBe(false);
  expect(traderIssues(emptyTraderProfile()).lawfulGoods).toBe("missing");
  const ready = {
    ...emptyTraderProfile(),
    legalName: "Hanna Handel",
    legalForm: "e.K.",
    street: "Kai 2",
    postalCode: "50667",
    city: "Köln",
    country: "DE",
    email: "hanna@example.com",
    lawfulGoods: true,
  };
  expect(traderIssues(ready)).toEqual({});
  const safety = emptyProductSafety();
  expect(safetyIssues(safety).manufacturerName).toBe("missing");
  safety.manufacturerName = "Fernwerk";
  safety.manufacturerAddress = "1 Road, Kyoto";
  safety.manufacturerContact = "https://fernwerk.example/contact";
  safety.manufacturerInEu = false;
  safety.productIdentifier = "Serie 9";
  safety.safetyWarnings = "Nicht ohne Schutzzaun betreiben.";
  expect(safetyIssues(safety).euResponsibleName).toBe("missing");
  safety.euResponsibleName = "EU Stelle";
  safety.euResponsibleAddress = "Domstr. 1, Köln";
  safety.euResponsibleContact = "eu@example.com";
  expect(safetyIssues(safety)).toEqual({});
});
