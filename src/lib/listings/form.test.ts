import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { emptyListingForm, formatListingPrice, validateListingStep, vatModesForSeller } from "./form";

test("listing prices use grouped digits and put the currency where the locale expects it", () => {
  expect(formatListingPrice("de", 28500, "EUR")).toBe("28.500 EUR");
  expect(formatListingPrice("en", 28500, "EUR")).toBe("EUR 28,500");
  expect(formatListingPrice("de", 24800.5, "EUR")).toBe("24.800,50 EUR");
});

test("plus VAT is offered only to dealers", () => {
  expect(vatModesForSeller("privat")).toEqual(["private_no_vat", "margin_scheme"]);
  expect(vatModesForSeller("haendler")).toContain("plus_vat");
  const form = { ...emptyListingForm(), vatMode: "plus_vat" as const, price: "10", place: "Bonn", year: "2020", operatingHours: "1", manufacturer: "A", model: "B", title: "C", defects: "keine", disclosure: true };
  expect(validateListingStep(2, form, 0, "privat").vatMode).toBe("vat");
  expect(validateListingStep(2, form, 0, "haendler").vatMode).toBeUndefined();
  expect(validateListingStep(2, form, 0).vatMode).toBeUndefined();
});

test("English product copy uses the fixed unavailable wording", () => {
  const files = [
    "messages/en.json",
    "src/components/listing-wizard.tsx",
    "src/app/(site)/[locale]/(public)/angebot/[slug]/page.tsx",
    "content/legal/agb.en.md",
  ];
  for (const file of files) {
    expect(readFileSync(file, "utf8"), file).not.toMatch(/not yet available/i);
  }
});
