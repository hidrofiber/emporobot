import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { TraderNotice } from "@/lib/traders/fields";
import { SellerNotice } from "./seller-notice";

function notice(contact: string, email = "hanna@example.com"): TraderNotice {
  return {
    legalName: "Hanna Handel",
    legalForm: "e.K.",
    street: "Kai 2",
    postalCode: "50667",
    city: "Köln",
    countryCode: "DE",
    email,
    phone: "",
    registerName: "",
    registerNumber: "",
    vatId: "",
    manufacturerName: "Fernwerk",
    manufacturerAddress: "1 Road, Kyoto",
    manufacturerContact: contact,
    manufacturerInEu: true,
    euResponsibleName: "",
    euResponsibleAddress: "",
    euResponsibleContact: "",
    productIdentifier: "Serie 9",
    safetyWarnings: "Nicht ohne Schutzzaun betreiben.",
    weeeRegistration: "",
    lucidNumber: "",
  };
}

function markup(contact: string, email?: string) {
  return renderToStaticMarkup(createElement(SellerNotice, { locale: "de", notice: notice(contact, email) }));
}

function hrefs(html: string) {
  return [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
}

test("manufacturer contact links only a parsed https address", () => {
  const linked = markup("https://fernwerk.example/contact");
  expect(hrefs(linked)).toContain("https://fernwerk.example/contact");
  expect(linked).toContain('rel="noopener noreferrer nofollow ugc"');
  expect(linked).not.toContain("target=");

  for (const value of ["http://example.com", "javascript:alert(1)", "data:text/html,hi", "//evil.example"]) {
    const html = markup(value);
    expect(hrefs(html), value).toEqual(["mailto:hanna@example.com"]);
    expect(html, value).toContain(value.replaceAll("&", "&amp;"));
  }
});

test("https links require a raw https:// prefix and use the normalized href", () => {
  const linked = markup("https://fernwerk.example/contact");
  expect(hrefs(linked)).toContain("https://fernwerk.example/contact");

  const upper = markup("HTTPS://fernwerk.example/contact");
  expect(hrefs(upper)).toContain("https://fernwerk.example/contact");
  expect(upper).toContain(">HTTPS://fernwerk.example/contact</a>");

  for (const value of ["https:/\\evil.example", "https:\\\\evil", "https:evil", "https:/evil"]) {
    const html = markup(value);
    expect(hrefs(html), value).toEqual(["mailto:hanna@example.com"]);
    expect(html, value).toContain(value);
    expect(html, value).not.toContain('href="https:');
  }
});

test("mailto links leave out subject, body and bcc", () => {
  const contact = markup("x@y.z?subject=a&body=b");
  expect(hrefs(contact)).toEqual(["mailto:hanna@example.com"]);
  expect(contact).toContain("x@y.z?subject=a&amp;body=b");
  expect(contact).not.toContain("mailto:x@y.z");

  const email = markup("Nähwerk Kundendienst, Nebelstadt", "x@y.z?bcc=z@z.z");
  expect(hrefs(email)).toEqual([]);
  expect(email).toContain("x@y.z?bcc=z@z.z");
  expect(email).not.toContain("mailto:");

  const plain = markup("eu@example.com");
  expect(hrefs(plain)).toContain("mailto:eu@example.com");
  expect(hrefs(plain)).toContain("mailto:hanna@example.com");
});
