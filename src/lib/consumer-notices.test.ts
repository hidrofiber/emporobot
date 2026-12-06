import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { publishedSeedListings, seedToListing } from "./sample-catalog";
import { BUSINESS_CUSTOMERS_NOTICE, PRIVATE_SALE_NOTICE } from "./consumer-notices";
import { termsSectionHref } from "@/components/private-sale-notice";
import { parseSignupConsent } from "./auth/signup-consent";

test("consumer notices use the published sentences and the terms section", () => {
  expect(PRIVATE_SALE_NOTICE.de).toBe(
    "Privatverkauf: Die besonderen Verbraucherrechte der EU, etwa das Widerrufsrecht, gelten für diesen Kauf nicht.",
  );
  expect(PRIVATE_SALE_NOTICE.en).toBe(
    "Private sale: The special consumer rights of the EU, such as the right of withdrawal, do not apply to this purchase.",
  );
  expect(BUSINESS_CUSTOMERS_NOTICE.de).toBe("Angebot nur für Unternehmer");
  expect(BUSINESS_CUSTOMERS_NOTICE.en).toBe("Business customers only");
  expect(termsSectionHref("de")).toBe("/de/agb/#8");
  expect(termsSectionHref("en")).toBe("/en/agb/#8");
  expect(PRIVATE_SALE_NOTICE.de).not.toMatch(/Geschäftsführ/);
  expect(PRIVATE_SALE_NOTICE.en).not.toMatch(/management/i);
});

test("the private-sale link is underlined and the enquiry summary does not skip a heading", () => {
  expect(readFileSync("src/styles/mockup.css", "utf8")).toMatch(
    /\.private-sale-note a\{[^}]*text-decoration:underline/,
  );
  const enquiry = readFileSync("src/components/inquiry-form.tsx", "utf8");
  expect(enquiry).not.toContain("<h3>");
  expect(enquiry).toContain("<h2>{title}</h2>");
  expect(readFileSync("src/lib/listings/store.ts", "utf8")).not.toMatch(/from\("profiles"\)\s*\.insert/);
  const sample = publishedSeedListings().map(seedToListing).find((row) => row.vatMode === "plus_vat");
  expect(sample?.sellerType).toBe("haendler");
  expect(sample?.title).toBe("Silbernaht Schweißarm");
  const card = readFileSync("src/components/live-offer-card.tsx", "utf8");
  const noticeAt = card.indexOf("<BusinessCustomersNotice");
  const priceAt = card.indexOf('className="price-row"');
  expect(noticeAt).toBeGreaterThan(-1);
  expect(noticeAt).toBeLessThan(priceAt);
  expect(card).toContain("compact");
  const footerCss = readFileSync("src/styles/marketplace.css", "utf8");
  const footerRule = footerCss.slice(footerCss.indexOf(".ftr-base nav a {"), footerCss.indexOf(".ftr-base nav a {") + 220);
  expect(footerRule).toContain("min-height: 24px");
  expect(footerCss).toContain("min-height: 44px");
  expect(readFileSync("src/styles/mockup.css", "utf8")).toContain(".ftr-base nav a{color:var(--color-text-secondary);display:inline-flex;align-items:center;min-height:24px");
});

test("registration asks for age and names the terms of use", () => {
  const form = readFileSync("src/components/auth/register-form.tsx", "utf8");
  expect(form).toContain('name="age"');
  expect(form).toContain('href="/agb"');
  expect(de.auth.ageMissing).toBe("Bitte bestätige, dass du mindestens 18 Jahre alt bist.");
  expect(de.auth.finishLead).toBe("Bitte bestätige dein Alter und die Nutzungsbedingungen, bevor das Konto angelegt wird.");
  expect(de.auth.finishFailed).toBe("Das Konto konnte nicht angelegt werden. Bitte versuche es erneut.");
  expect(de.auth.alreadySignedIn).toBe("Du bist angemeldet.");
  expect(de.auth.ageConfirm).toBe("Ich bin mindestens 18 Jahre alt");
  expect(en.auth.ageConfirm).toBe("I am at least 18 years old");
  expect(de.auth.terms).toBe("Nutzungsbedingungen");
  expect(en.auth.terms).toBe("Terms of Use");
  expect(de.footer.terms).toBe("Nutzungsbedingungen");
  expect(en.footer.terms).toBe("Terms of Use");
});

test("stored signup consent requires both checkboxes", () => {
  expect(parseSignupConsent(null)).toBeNull();
  expect(parseSignupConsent('{"age":true,"terms":false,"sellerType":"privat","company":"","vat":"","locale":"de","displayName":""}')).toBeNull();
  expect(
    parseSignupConsent('{"age":true,"terms":true,"sellerType":"haendler","company":"Ada","vat":"DE1","locale":"en","displayName":"Ada"}'),
  ).toMatchObject({ sellerType: "haendler", locale: "en", displayName: "Ada" });
});
