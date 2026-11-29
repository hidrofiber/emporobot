import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LegalArticle } from "@/components/legal-article";
import { routing, type Locale } from "@/i18n/routing";
import { DRAFT_NOTICE, LEGAL_ROBOTS, LEGAL_SLUGS, readLegalMarkdown } from "@/lib/legal/content";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";

function renderPage(locale: Locale, slug: (typeof LEGAL_SLUGS)[number]) {
  const markdown = readLegalMarkdown(locale, slug);
  const html = renderToStaticMarkup(
    createElement(LegalArticle, {
      markdown,
      draftNotice: DRAFT_NOTICE[locale],
      renderLink: (href: string, children: ReactNode) => createElement("a", { href }, children),
    }),
  );
  return { markdown, html };
}

test("draft notices name the text as not yet legally reviewed", () => {
  expect(DRAFT_NOTICE.de).toBe("Entwurf – noch nicht rechtlich geprüft");
  expect(DRAFT_NOTICE.en).toBe("Draft – not yet legally reviewed");
  expect(LEGAL_ROBOTS).toBe("noindex");
});

test("legal pages show the draft notice and no management wording", () => {
  for (const locale of routing.locales) {
    for (const slug of LEGAL_SLUGS) {
      const { markdown, html } = renderPage(locale, slug);
      expect(html, `${locale}/${slug}`).toContain(DRAFT_NOTICE[locale]);
      expect(markdown, `${locale}/${slug}`).not.toMatch(/Geschäftsführ/i);
      expect(markdown, `${locale}/${slug}`).not.toMatch(/management/i);
      expect(html, `${locale}/${slug}`).not.toMatch(/Geschäftsführ/i);
      expect(html, `${locale}/${slug}`).not.toMatch(/management/i);
      expect(html, `${locale}/${slug}`).toContain('class="legal-mark"');
      expect(html, `${locale}/${slug}`).toContain("⚖️");
    }
  }
});

test("placeholders and review marks stay visible", () => {
  const deImprint = renderPage("de", "impressum").html;
  const enImprint = renderPage("en", "impressum").html;
  expect(deImprint).toContain('<mark class="legal-mark">[STRASSE UND HAUSNUMMER]</mark>');
  expect(deImprint).toContain('<mark class="legal-mark">[E-MAIL-ADRESSE, z. B. kontakt@emporobot.com]</mark>');
  expect(enImprint).toContain('<mark class="legal-mark">[STREET AND NUMBER]</mark>');
  expect(enImprint).toContain('<mark class="legal-mark">[EMAIL ADDRESS]</mark>');
  expect(deImprint).toMatch(/<mark class="legal-mark">⚖️/);
  expect(enImprint).toMatch(/<mark class="legal-mark">⚖️/);
});

test("privacy and terms use the v2 drafts", () => {
  const dePrivacy = renderPage("de", "datenschutz").html;
  const enPrivacy = renderPage("en", "datenschutz").html;
  const deTerms = renderPage("de", "agb").html;
  const enTerms = renderPage("en", "agb").html;

  expect(dePrivacy).toContain("Entwurf v2");
  expect(dePrivacy).toContain("Supabase");
  expect(dePrivacy).toContain("Social Login");
  expect(dePrivacy).toContain("7 Tage");
  expect(dePrivacy).toContain("Partner");
  expect(dePrivacy).toContain('<mark class="legal-mark">[PROJEKT-REF]</mark>');

  expect(enPrivacy).toContain("Draft v2");
  expect(enPrivacy).toContain("Supabase");
  expect(enPrivacy).toContain("7 days");
  expect(enPrivacy).toContain('<mark class="legal-mark">[PROJECT-REF]</mark>');

  expect(deTerms).toContain(">14a. Partner- und Händlerangebote</h2>");
  expect(deTerms).toContain("Partnerangebote");
  expect(enTerms).toContain(">14a. Partner and merchant offers</h2>");
  expect(enTerms).toContain('href="/datenschutz"');
  expect(enTerms).not.toContain("/en/privacy");
  expect(deTerms).toContain('href="/datenschutz"');
});

test("rendered headings and tables match the drafts", () => {
  for (const locale of routing.locales) {
    for (const slug of LEGAL_SLUGS) {
      const { markdown, html } = renderPage(locale, slug);
      const headings = markdown.split("\n").filter((line) => /^#{1,4}\s+/.test(line)).length;
      const tables = markdown.split("\n").filter((line) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)).length;
      expect(html.match(/<h[1-4]\b/g)?.length ?? 0, `${locale}/${slug} headings`).toBe(headings);
      expect(html.match(/<table\b/g)?.length ?? 0, `${locale}/${slug} tables`).toBe(tables);
    }
  }
});

test("english waitlist placeholder uses a company domain", () => {
  expect(de.waitlist.emailPlaceholder).toBe("name@firma.de");
  expect(en.waitlist.emailPlaceholder).toBe("name@company.com");
  expect(JSON.stringify(de)).not.toMatch(/Geschäftsführ/);
  expect(JSON.stringify(en)).not.toMatch(/management/i);
});
