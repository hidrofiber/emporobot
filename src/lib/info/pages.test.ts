import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { InfoArticle } from "@/components/info-page";
import { routing, type Locale } from "@/i18n/routing";
import { infoMessages } from "@/lib/info/copy";
import { INFO_SLUGS, type InfoBlock, type InfoCatalog, type InfoPageCopy } from "@/lib/info/types";
import { languageSwitchHref } from "@/lib/language-switch-href";
import { pageMetadata } from "@/lib/site";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => createElement("a", { href, className }, children),
}));

const FORBIDDEN = [/Geschäftsführ/i, /Demnächst/, /Coming soon/i, /€/, /\bEUR\b/, /noch nicht rechtlich geprüft/i, /not yet legally reviewed/i];

const ALLOWED_HREFS = new Set([
  "/",
  "/impressum",
  "/agb",
  "/#vertrauen",
  "/inserat",
  "/kontakt",
  "/hilfe",
  "/registrieren",
  "/konto/anfragen",
  "/ueber-uns",
  "/versand-und-zoll",
  "/passwort-vergessen",
  "/passwort-zuruecksetzen",
  "/konto/daten",
  "/anmelden",
  "/konto",
  "/kontakt/?betreff=dsa",
  "mailto:support@emporobot.com",
]);

function renderPage(locale: Locale, copy: InfoPageCopy) {
  const catalog = infoMessages[locale];
  return renderToStaticMarkup(
    createElement(InfoArticle, { copy, home: catalog.home, breadcrumb: catalog.breadcrumb }),
  );
}

function texts(copy: InfoPageCopy) {
  const found: string[] = [copy.title, copy.description, copy.lead];
  for (const block of copy.blocks) found.push(...blockTexts(block));
  if (copy.actions) {
    found.push(copy.actions.primary.label, copy.actions.primary.href, copy.actions.secondary.label, copy.actions.secondary.href);
  }
  return found;
}

function blockTexts(block: InfoBlock): string[] {
  switch (block.type) {
    case "p":
    case "h2":
      return [block.text];
    case "ul":
    case "ol":
      return block.items;
    case "cards":
      return block.items.flatMap((item) => [item.title ?? "", item.text]);
    case "note":
      return [block.title, block.text];
    case "faq":
      return [block.title, ...block.items.flatMap((item) => [item.q, item.a])];
    case "actions":
      return [];
    default:
      return [];
  }
}

test("info pages keep the shared slug, indexable robots and the spec metadata", async () => {
  for (const locale of routing.locales) {
    const catalog: InfoCatalog = infoMessages[locale];
    for (const slug of INFO_SLUGS) {
      const copy = catalog[slug];
      const meta = pageMetadata({
        locale,
        title: copy.title,
        description: copy.description,
        path: copy.path,
      });
      expect(meta.robots, `${locale}/${slug}`).toEqual({ index: true, follow: true });
      expect(meta.alternates, `${locale}/${slug}`).toEqual({
        canonical: `https://emporobot.com/${locale}${copy.path}/`,
        languages: {
          de: `https://emporobot.com/de${copy.path}/`,
          en: `https://emporobot.com/en${copy.path}/`,
          "x-default": `https://emporobot.com/en${copy.path}/`,
        },
      });
      expect(languageSwitchHref(copy.path, false), copy.path).toBe(copy.path);
      expect(languageSwitchHref(copy.path, false, "betreff=dsa")).toBe(`${copy.path}?betreff=dsa`);
    }
  }
  const entries = await sitemap();
  expect(entries.some((entry) => entry.url === "https://emporobot.com/de/ueber-uns/")).toBe(true);
  expect(entries.some((entry) => entry.url === "https://emporobot.com/en/hilfe/")).toBe(true);
  expect(infoMessages.de.about.title).toBe("Über uns");
  expect(infoMessages.en.about.title).toBe("About");
  expect(infoMessages.de.dealers.title).toBe("Für Händler");
  expect(infoMessages.en.dealers.title).toBe("For dealers");
  expect(infoMessages.de.shipping.title).toBe("Versand und Zoll");
  expect(infoMessages.en.shipping.title).toBe("Shipping and customs");
  expect(infoMessages.de.help.title).toBe("Hilfe");
  expect(infoMessages.en.help.title).toBe("Help");
  expect(infoMessages.de.about.description).toContain("Wir vermitteln nur");
  expect(infoMessages.en.about.description).toContain("We only mediate");
  expect(infoMessages.de.dealers.description).toContain("Zum Start kostenlos");
  expect(infoMessages.en.dealers.description).toContain("Free at launch");
});

test("info copy has no management wording, prices, draft banner or foreign slugs", () => {
  for (const locale of routing.locales) {
    for (const slug of INFO_SLUGS) {
      const copy = infoMessages[locale][slug];
      const joined = texts(copy).join("\n");
      for (const pattern of FORBIDDEN) {
        expect(joined, `${locale}/${slug} ${pattern}`).not.toMatch(pattern);
      }
      expect(joined, `${locale}/${slug}`).not.toMatch(/\/en\/register|\/en\/list|\/zustandsstufen|\/sicher-kaufen/);
      expect(joined, `${locale}/${slug}`).not.toMatch(/\b(Beispiel|Demo|fiktiv|Coming soon)\b/i);
      const html = renderPage(locale, copy);
      for (const pattern of FORBIDDEN) {
        expect(html, `${locale}/${slug} html ${pattern}`).not.toMatch(pattern);
      }
      expect(html, `${locale}/${slug}`).not.toContain('class="legal-mark"');
      expect(html, `${locale}/${slug}`).toContain('id="inhalt"');
      expect(html, `${locale}/${slug}`).toContain('class="legal min-w-0 max-w-full"');
      expect(html, `${locale}/${slug}`).toContain('class="wrap min-w-0"');
      expect(html, `${locale}/${slug}`).toContain('class="crumbs"');
      for (const href of html.matchAll(/href="([^"]+)"/g)) {
        expect(ALLOWED_HREFS.has(href[1] ?? ""), `${locale}/${slug} ${href[1]}`).toBe(true);
      }
    }
  }
});

test("about, dealers, shipping and help render the spec structure", () => {
  const deAbout = renderPage("de", infoMessages.de.about);
  const enAbout = renderPage("en", infoMessages.en.about);
  expect(deAbout).toContain("Hidro Youssef");
  expect(deAbout).toContain('href="/impressum"');
  expect(deAbout).toContain('href="/agb"');
  expect(deAbout).toContain('href="/#vertrauen"');
  expect(deAbout).toContain(">Startseite</a>");
  expect(enAbout).toContain(">Home</a>");
  expect(enAbout).toContain("Emporobot only mediates");

  const deDealers = renderPage("de", infoMessages.de.dealers);
  const enDealers = renderPage("en", infoMessages.en.dealers);
  expect(deDealers).toContain("Kostenlos zum Start");
  expect(deDealers).toContain("keine Preispläne");
  expect(deDealers).toContain('class="btn btn-primary shape-ctrl"');
  expect(deDealers).toContain(">Konto erstellen</a>");
  expect(deDealers).toContain('class="btn btn-ghost shape-ctrl"');
  expect(deDealers).toContain(">Roboter inserieren</a>");
  expect(deDealers).toContain('href="/registrieren"');
  expect(deDealers).toContain('href="/konto/anfragen"');
  expect(enDealers).toContain("Free at launch");
  expect(enDealers).toContain(">Create an account</a>");
  expect(enDealers).toContain(">List a robot</a>");
  expect(deDealers.match(/<article/g)?.length).toBe(4);

  const deShipping = renderPage("de", infoMessages.de.shipping);
  const enShipping = renderPage("en", infoMessages.en.shipping);
  expect(deShipping.indexOf('class="note"')).toBeGreaterThan(-1);
  expect(deShipping.indexOf('class="note"')).toBeLessThan(deShipping.indexOf("Abholung vor Ort"));
  expect(deShipping).toContain("<b>Keine Rechts-, Steuer- oder Zollberatung.</b>");
  expect(deShipping).toContain("Emporobot organisiert keinen Transport");
  expect(deShipping).toContain("EXW (ab Werk)");
  expect(deShipping).toContain("nicht automatisch auf Emporobot");
  expect(enShipping.indexOf('class="note"')).toBeLessThan(enShipping.indexOf("Pickup on site"));
  expect(enShipping).toContain("<b>This is not legal, tax or customs advice.</b>");
  expect(enShipping).toContain("EXW (Ex Works)");
  expect(deShipping.match(/<article/g)?.length).toBe(4);

  const deHelp = renderPage("de", infoMessages.de.help);
  const enHelp = renderPage("en", infoMessages.en.help);
  expect(deHelp.match(/<details class="faq">/g)?.length).toBe(11);
  expect(enHelp.match(/<details class="faq">/g)?.length).toBe(11);
  expect(deHelp).toContain("<summary>Wie unterscheide ich ein privates und ein gewerbliches Konto?</summary>");
  expect(enHelp).toContain("<summary>Does Emporobot inspect the machines?</summary>");
  expect(deHelp).toContain('href="/kontakt/?betreff=dsa"');
  expect(enHelp).toContain('href="/kontakt/?betreff=dsa"');
  expect(deHelp).toContain('href="mailto:support@emporobot.com"');
  expect(deHelp).toContain(">Kontaktformular</a>");
  expect(deHelp).not.toContain("[Kontaktformular]");
  expect(enHelp).not.toContain("[contact form]");
  expect(deHelp).toContain("noch nicht verfügbar");
  expect(enHelp).toContain("not available yet");
  expect(deHelp).not.toContain("<button");
  const summaries = [...deHelp.matchAll(/<summary>(.*?)<\/summary>/g)].map((match) => match[1] ?? "");
  expect(summaries.join(" ")).not.toContain("href=");
});

test("the footer turns the four info entries into links and keeps the legal links", () => {
  const footer = readFileSync(path.join(process.cwd(), "src/components/site-footer.tsx"), "utf8");
  expect(footer).not.toContain("UnavailableNote");
  expect(footer).toContain('href="/fuer-haendler"');
  expect(footer).toContain('href="/versand-und-zoll"');
  expect(footer).toContain('href="/ueber-uns"');
  expect(footer).toContain('href="/hilfe"');
  expect(footer).toContain('href="/beispiele"');
  expect(footer).toContain('href="/impressum"');
  expect(footer).toContain('href="/kontakt"');
  expect(footer).toContain('href="/datenschutz"');
  expect(footer).toContain('href="/agb"');
  expect(footer).toContain('href="/#vertrauen"');
  expect(footer).toContain('href="/#kategorien"');
  expect(footer).not.toContain('href="#vertrauen"');
  expect(footer).not.toContain('href="#kategorien"');
  expect(infoMessages.de.home).toBe("Startseite");
  const messages = JSON.parse(readFileSync(path.join(process.cwd(), "messages/de.json"), "utf8")) as {
    footer: Record<string, string>;
  };
  const english = JSON.parse(readFileSync(path.join(process.cwd(), "messages/en.json"), "utf8")) as {
    footer: Record<string, string>;
  };
  expect(messages.footer.dealers).toBe("Für Händler");
  expect(messages.footer.shipping).toBe("Versand und Zoll");
  expect(messages.footer.aboutUs).toBe("Über uns");
  expect(messages.footer.help).toBe("Hilfe");
  expect(messages.footer.soon).toBe("Noch nicht verfügbar");
  expect(english.footer.dealers).toBe("For dealers");
  expect(english.footer.shipping).toBe("Shipping and customs");
  expect(english.footer.aboutUs).toBe("About");
  expect(english.footer.help).toBe("Help");
  expect(english.footer.soon).toBe("Not available yet");
  expect(english.footer.samples).toBe("Samples");
  expect(messages.footer.samples).toBe("Beispiele");
  expect(messages.footer.imprint).toBe("Impressum");
  expect(messages.footer.privacy).toBe("Datenschutz");
  expect(messages.footer.terms).toBe("Nutzungsbedingungen");
  expect(messages.footer.contact).toBe("Kontakt");
  expect(messages.footer.report).toBe("Meldung");
  expect(english.footer.imprint).toBe("Legal notice");
  expect(english.footer.privacy).toBe("Privacy");
  expect(english.footer.terms).toBe("Terms of Use");
  expect(english.footer.contact).toBe("Contact");
  expect(english.footer.report).toBe("Report");
  expect(footer).toContain('href="/kontakt/?betreff=dsa"');
});
