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

test("the sample dealer Silbernaht shows fictional seller and safety details", () => {
  const row = publishedSeedListings().find((item) => item.id === "d1000000-0000-4000-8000-000000000002");
  expect(row?.sellerName).toBe("Kontor Silbernaht");
  const listing = seedToListing(row!);
  const notice = listing.traderNotice;
  expect(notice?.legalName).toContain("Beispiel");
  expect(notice?.street).toContain("Beispiel");
  expect(notice?.manufacturerInEu).toBe(false);
  expect(notice?.euResponsibleName).toContain("Beispiel");
  expect(notice?.productIdentifier).toContain("Beispiel");
  expect(notice?.email.endsWith(".example") || notice?.email.endsWith(".invalid")).toBe(true);
  const html = renderToStaticMarkup(createElement(SellerNotice, { locale: "de", notice: notice! }));
  expect(html).toContain("Produktsicherheit");
  expect(html).toContain("Beispielgasse 12");
  expect(html).toContain("WEEE-BEISPIEL-0002");
});

test("sample suggestions follow seed titles", () => {
  const hits = suggestionsFor("nebel");
  expect(hits.some((item) => item.labelDe.includes("Nebelwerk"))).toBe(true);
  expect(suggestionsFor("")).toEqual([]);
  expect(suggestionsFor("x")).toEqual([]);
});
