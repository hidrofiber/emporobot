import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { renderLegalMarkdown } from "./render";

function html(markdown: string) {
  return renderToStaticMarkup(
    createElement(
      "div",
      null,
      renderLegalMarkdown(markdown, (href, children: ReactNode) => createElement("a", { href }, children), "de"),
    ),
  );
}

test("email addresses in German and English legal text become mailto links", () => {
  const de = html("E-Mail: support@emporobot.com. Danach ein Satz.");
  const en = html("Email support@emporobot.com, then more.");
  expect(de).toContain('href="mailto:support@emporobot.com">support@emporobot.com</a>.');
  expect(en).toContain('href="mailto:support@emporobot.com">support@emporobot.com</a>,');
  expect(de).not.toContain("mailto:support@emporobot.com.");
  expect(en).not.toContain("mailto:support@emporobot.com,");
  expect(html("Schreiben Sie an support@emporobot.com; danke.")).toContain(
    'href="mailto:support@emporobot.com">support@emporobot.com</a>;',
  );
  expect(html("Kontakt (support@emporobot.com).")).toContain(
    'href="mailto:support@emporobot.com">support@emporobot.com</a>).',
  );
});

test("an address that is already linked is not linked again", () => {
  const linked = html("[support@emporobot.com](mailto:support@emporobot.com)");
  const other = html("[support@emporobot.com](https://emporobot.com/de/kontakt/)");
  expect(linked.match(/<a\b/g)).toHaveLength(1);
  expect(linked).toContain('href="mailto:support@emporobot.com"');
  expect(linked).not.toContain("<a href=\"mailto:support@emporobot.com\"><a");
  expect(other.match(/<a\b/g)).toHaveLength(1);
  expect(other).toContain('href="https://emporobot.com/de/kontakt/"');
  expect(other).not.toContain("mailto:");
});

test("DSA contact points already name support@emporobot.com", () => {
  const root = path.join(process.cwd(), "content", "legal");
  const deImprint = readFileSync(path.join(root, "impressum.md"), "utf8");
  const enImprint = readFileSync(path.join(root, "impressum.en.md"), "utf8");
  const deTerms = readFileSync(path.join(root, "agb.md"), "utf8");
  const enTerms = readFileSync(path.join(root, "agb.en.md"), "utf8");
  expect(deImprint).toContain("Art. 11 DSA):** support@emporobot.com");
  expect(deImprint).toContain("Art. 12 DSA):** support@emporobot.com");
  expect(enImprint).toContain("Art. 11 DSA):** support@emporobot.com");
  expect(enImprint).toContain("Art. 12 DSA):** support@emporobot.com");
  expect(deTerms).toContain("15.7 **Kontaktstellen (Art. 11, 12 DSA):** support@emporobot.com");
  expect(enTerms).toContain("15.7 **Points of contact (Art. 11, 12 DSA):** support@emporobot.com");
  for (const source of [deImprint, enImprint, deTerms, enTerms]) {
    expect(source).not.toContain("[DSA-KONTAKT-E-MAIL]");
    expect(source).not.toContain("[DSA CONTACT EMAIL]");
  }
  const rendered = html(deImprint);
  expect(rendered).toContain('href="mailto:support@emporobot.com"');
  expect(html(enTerms)).toContain('href="mailto:support@emporobot.com"');
});
