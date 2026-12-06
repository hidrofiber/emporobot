import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { SellerNotice } from "@/components/seller-notice";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { getHomeCatalog, publishedSeedListings, seedToListing, suggestionsFor } from "./sample-catalog";

const REAL_BRANDS = [
  "boston dynamics",
  "universal robots",
  "abb",
  "kuka",
  "fanuc",
  "dji",
  "tesla",
  "figure",
  "agility",
  "unitree",
  "irobot",
  "xiaomi",
  "ubtech",
  "softbank",
];

test("homepage catalog comes from the published sample seed", () => {
  const catalog = getHomeCatalog();
  const published = publishedSeedListings();
  expect(catalog.source).toBe("seed");
  expect(published).toHaveLength(24);
  expect(catalog.categories.map((category) => category.id)).toEqual([...CATEGORY_ORDER]);
  expect(catalog.recommended[0]?.title).toBe("Nebelwerk Gelenkarm");
  expect(catalog.recommended.some((listing) => listing.highlight)).toBe(true);
  expect(published.some((listing) => listing.status !== "published")).toBe(false);
  expect(published.map((listing) => listing.title)).not.toContain("Graupelzange Ersatz");

  const blob = JSON.stringify(catalog).toLowerCase();
  for (const brand of REAL_BRANDS) {
    expect(blob).not.toContain(brand);
  }
});

test("the sample dealer Silbernaht shows the required seller details without invented contacts", () => {
  const row = publishedSeedListings().find((item) => item.id === "d1000000-0000-4000-8000-000000000002");
  expect(row?.sellerName).toBe("Kontor Silbernaht");
  const listing = seedToListing(row!);
  const notice = listing.traderNotice;
  expect(notice).toMatchObject({
    legalName: "Kontor Silbernaht",
    legalForm: "Inc.",
    city: "Silberfurt",
    manufacturerName: "Nähwerk",
    productIdentifier: "SN-2",
    manufacturerInEu: true,
    email: "support@emporobot.com",
    phone: "",
    registerName: "",
    registerNumber: "",
    vatId: "",
    manufacturerContact: "Nähwerk Kundendienst, Nebelstadt",
    weeeRegistration: "",
    lucidNumber: "",
  });
  expect(notice?.safetyWarnings).toBe("Nicht ohne Schutzzaun betreiben.");
  const html = renderToStaticMarkup(createElement(SellerNotice, { locale: "de", notice: notice! }));
  expect(html).toContain("Produktsicherheit");
  expect(html).toContain("Kontor Silbernaht");
  expect(html).toContain("Silbersteg 4");
  expect(html).toContain("Nähwerk");
  expect(html).toContain("SN-2");
  expect(html).toContain("Nähwerk Kundendienst, Nebelstadt");
  expect(html).toContain('href="mailto:support@emporobot.com"');
  expect(html).toContain(">Über den Emporobot-Support</a>");
  expect(html).not.toContain(">support@emporobot.com<");
  expect(html).not.toContain(">E-Mail<");
  expect(html).not.toMatch(/silbernaht\.example|Beispiel|Muster|Demo|\.invalid|USt-IdNr|WEEE|LUCID|Telefon|Register/);
  const en = renderToStaticMarkup(createElement(SellerNotice, { locale: "en", notice: notice! }));
  expect(en).toContain(">Contact<");
  expect(en).toContain(">Via Emporobot support</a>");
});

test("a seller email that is not the platform address stays a mailto address", () => {
  const row = publishedSeedListings().find((item) => item.id === "d1000000-0000-4000-8000-000000000002");
  const notice = { ...seedToListing(row!).traderNotice!, email: "  Verkauf@Robotechnik.de " };
  const html = renderToStaticMarkup(createElement(SellerNotice, { locale: "de", notice }));
  expect(html).toContain(">E-Mail<");
  expect(html).toContain('href="mailto:Verkauf@Robotechnik.de"');
  expect(html).toContain(">Verkauf@Robotechnik.de</a>");
  expect(html).not.toContain("Über den Emporobot-Support");
  const spaced = renderToStaticMarkup(
    createElement(SellerNotice, { locale: "de", notice: { ...notice, email: "  support@emporobot.com  " } }),
  );
  expect(spaced).toContain(">Über den Emporobot-Support</a>");
  expect(spaced).toContain('href="mailto:support@emporobot.com"');
});

test("sample suggestions follow seed titles", () => {
  const hits = suggestionsFor("nebel");
  expect(hits.some((item) => item.labelDe.includes("Nebelwerk"))).toBe(true);
  expect(suggestionsFor("")).toEqual([]);
  expect(suggestionsFor("x")).toEqual([]);
});
