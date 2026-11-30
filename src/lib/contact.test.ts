import { expect, test } from "vitest";
import { CONTACT_EMAIL, contactMailto, contactSubject } from "./contact";

test("the contact form opens a mailto to the support address", () => {
  const href = contactMailto({
    locale: "de",
    name: "Ada Beispiel",
    email: "ada@example.com",
    message: "Hallo\nZeile 2",
  });
  expect(href.startsWith(`mailto:${CONTACT_EMAIL}?`)).toBe(true);
  const url = new URL(href);
  expect(url.protocol).toBe("mailto:");
  expect(url.pathname).toBe(CONTACT_EMAIL);
  expect(url.searchParams.get("subject")).toBe("Kontakt über emporobot.com");
  expect(url.searchParams.get("body")).toBe("Name: Ada Beispiel\nE-Mail: ada@example.com\n\nHallo\nZeile 2");
});

test("the english mailto uses the english subject and labels", () => {
  const href = contactMailto({
    locale: "en",
    name: "Ada Example",
    email: "ada@example.com",
    message: "Hello",
  });
  const url = new URL(href);
  expect(url.searchParams.get("subject")).toBe("Contact via emporobot.com");
  expect(url.searchParams.get("body")).toBe("Name: Ada Example\nEmail: ada@example.com\n\nHello");
});

test("betreff=dsa selects the DSA subject in the mailto", () => {
  expect(contactSubject("dsa")).toBe("dsa");
  expect(contactSubject("other")).toBe("general");
  expect(contactSubject(null)).toBe("general");
  const href = contactMailto({
    locale: "de",
    name: "Ada Beispiel",
    email: "ada@example.com",
    message: "https://emporobot.com/de/angebot/beispiel/",
    subject: "dsa",
  });
  const url = new URL(href);
  expect(url.searchParams.get("subject")).toBe("Rechtswidrige Inhalte melden (DSA)");
  expect(contactMailto({ locale: "en", name: "Ada", email: "a@b.co", message: "x", subject: "dsa" })).toContain(
    encodeURIComponent("Report illegal content (DSA)"),
  );
});
