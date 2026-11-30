import { expect, test } from "vitest";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { getHomeCatalog, publishedSeedListings, suggestionsFor } from "./sample-catalog";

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

test("sample suggestions follow seed titles", () => {
  const hits = suggestionsFor("nebel");
  expect(hits.some((item) => item.labelDe.includes("Nebelwerk"))).toBe(true);
  expect(suggestionsFor("")).toEqual([]);
  expect(suggestionsFor("x")).toEqual([]);
});
