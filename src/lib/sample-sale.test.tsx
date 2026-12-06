import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { InquiryForm } from "@/components/inquiry-form";
import { showSampleNotices } from "@/lib/footer-sample";
import { isIndexableListing, isSampleListing } from "@/lib/indexing";
import { LEGAL_DRAFT } from "@/lib/legal/content";
import { isExampleCatalog, publishedSeedListings } from "@/lib/sample-catalog";

const DRAFT = /Entwurf|Draft|rechtlich geprüft|legally reviewed/i;

test("legal meta descriptions drop the draft wording when the texts are published", () => {
  expect(LEGAL_DRAFT).toBe(false);
  const texts = [
    de.legal.imprintDescription,
    de.legal.privacyDescription,
    de.legal.termsDescription,
    en.legal.imprintDescription,
    en.legal.privacyDescription,
    en.legal.termsDescription,
  ];
  for (const text of texts) {
    expect(text, text).not.toMatch(DRAFT);
    expect(text.length, text).toBeGreaterThan(20);
  }
  expect(de.legal.imprintDescription).toContain("Impressum von Emporobot");
  expect(en.legal.imprintDescription).toContain("Legal notice for Emporobot");
});

test("sample listings are labelled, not for sale, and do not fake a sent enquiry", () => {
  expect(isExampleCatalog()).toBe(true);
  const id = publishedSeedListings()[0]?.id ?? "";
  expect(isSampleListing(id)).toBe(true);
  expect(isIndexableListing(id)).toBe(false);
  expect(isSampleListing("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")).toBe(false);
  expect(showSampleNotices(publishedSeedListings())).toBe(true);
  expect(showSampleNotices([{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }])).toBe(false);
  expect(showSampleNotices([])).toBe(false);
  expect(showSampleNotices(publishedSeedListings())).toBe(isExampleCatalog());

  const html = renderToStaticMarkup(
    createElement(InquiryForm, {
      locale: "de",
      slug: id,
      svg: "<svg></svg>",
      title: "Silbernaht",
      price: "2.640",
      currency: "USD",
      place: "Silberfurt",
      condition: "Neu",
    }),
  );
  expect(html).toContain("Beispielinserat – nicht kaufbar");
  expect(html).toContain("Noch nicht verfügbar");
  expect(html).toContain("Du kannst hier keine Kaufanfrage senden.");
  expect(html).toContain('disabled=""');
  expect(html).toContain('aria-describedby="sample-sale-reason"');
  expect(html).toContain('id="sample-sale-reason"');
  expect(html).not.toContain("btn-primary");
  expect(html).not.toContain("Anfrage aufgenommen");
  expect(html).not.toContain("Alex Beispiel");
  expect(html).toContain("<h2>Silbernaht</h2>");
});
