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

test("manufacturer contact accepts trimmed free text of 3 to 300 characters", () => {
  const safety = {
    ...emptyProductSafety(),
    manufacturerName: "Fernwerk",
    manufacturerAddress: "1 Road, Kyoto",
    manufacturerInEu: true,
    productIdentifier: "Serie 9",
    safetyWarnings: "Nicht ohne Schutzzaun betreiben.",
    manufacturerContact: "",
  };
  expect(safetyIssues(safety).manufacturerContact).toBe("missing");
  safety.manufacturerContact = "  ab  ";
  expect(safetyIssues(safety).manufacturerContact).toBe("invalid");
  safety.manufacturerContact = " äöü ";
  expect(safetyIssues(safety).manufacturerContact).toBeUndefined();
  safety.manufacturerContact = "Nähwerk Kundendienst, Nebelstadt";
  expect(safetyIssues(safety).manufacturerContact).toBeUndefined();
  safety.manufacturerContact = "a".repeat(300);
  expect(safetyIssues(safety).manufacturerContact).toBeUndefined();
  safety.manufacturerContact = "a".repeat(301);
  expect(safetyIssues(safety).manufacturerContact).toBe("long");
  safety.manufacturerName = "\t\n \r";
  expect(safetyIssues(safety).manufacturerName).toBe("missing");
  safety.manufacturerName = "Fernwerk";
  safety.manufacturerContact = "\t\t\t";
  expect(safetyIssues(safety).manufacturerContact).toBe("missing");
  safety.manufacturerContact = "\n ab \t";
  expect(safetyIssues(safety).manufacturerContact).toBe("invalid");
  safety.manufacturerContact = "\r\nNähwerk\t";
  expect(safetyIssues(safety).manufacturerContact).toBeUndefined();
});

test("a trader email rejects mailto query characters", () => {
  const profile = {
    ...emptyTraderProfile(),
    legalName: "Hanna Handel",
    legalForm: "e.K.",
    street: "Kai 2",
    postalCode: "50667",
    city: "Köln",
    country: "DE",
    email: "x@y.z?subject=a&body=b",
    lawfulGoods: true,
  };
  expect(traderIssues(profile).email).toBe("invalid");
});
