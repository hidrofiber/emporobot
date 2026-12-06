import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { hasProjectPathPrefix, projectPathHits, withoutLegalPreviewMention } from "./ionos-export";

test("the pages path prefix is not the emporobot.com host", () => {
  expect(hasProjectPathPrefix("https://emporobot.com/de/")).toBe(false);
  expect(hasProjectPathPrefix("support@emporobot.com")).toBe(false);
  expect(hasProjectPathPrefix("/emporobot/de/")).toBe(true);
  expect(hasProjectPathPrefix("https://hidrofiber.github.io/emporobot")).toBe(true);
  expect(hasProjectPathPrefix("Unter hidrofiber.github.io/emporobot betreiben wir")).toBe(true);
  expect(hasProjectPathPrefix("hidrofiber.github.io/emporobot/_next/static/chunk.js")).toBe(true);
  expect(hasProjectPathPrefix('src="/emporobot/_next/static/chunk.js"')).toBe(true);
  expect(hasProjectPathPrefix(withoutLegalPreviewMention("Unter hidrofiber.github.io/emporobot betreiben wir"))).toBe(false);
  expect(hasProjectPathPrefix(withoutLegalPreviewMention("https://hidrofiber.github.io/emporobot/_next/static/chunk.js"))).toBe(true);
});

function alternateHref(html: string, lang: string) {
  const tags = html.match(/<link\b[^>]*>/gi) ?? [];
  const tag = tags.find((item) => new RegExp(`hreflang="${lang}"`, "i").test(item));
  return tag?.match(/href="([^"]+)"/i)?.[1] ?? "";
}

const out = path.join(process.cwd(), "out");
const marker = path.join(out, ".htaccess");
const required = process.env.REQUIRE_IONOS_EXPORT === "1";

test.skipIf(!required && !existsSync(marker))("the IONOS export has no /emporobot path and canonicalises to emporobot.com", () => {
  if (!existsSync(marker)) throw new Error("out/.htaccess fehlt. Zuerst npm run build:ionos.");
  expect(projectPathHits(out)).toEqual([]);
  const home = readFileSync(path.join(out, "de", "index.html"), "utf8");
  const head = home.toLowerCase();
  expect(head).toContain('rel="canonical"');
  expect(head).toContain('href="https://emporobot.com/de/"');
  expect(head).toContain('href="https://emporobot.com/en/"');
  expect(head).toContain('hreflang="de"');
  expect(head).toContain('hreflang="en"');
  expect(head).toContain('hreflang="x-default"');
  expect(alternateHref(home, "x-default")).toBe("https://emporobot.com/en/");
  const entry = readFileSync(path.join(out, "index.html"), "utf8");
  expect(alternateHref(entry, "x-default")).toBe("https://emporobot.com/en/");
  const robots = readFileSync(path.join(out, "robots.txt"), "utf8");
  expect(robots).toContain("Sitemap: https://emporobot.com/sitemap.xml");
  expect(robots).toContain("Allow: /");
  expect(robots).not.toContain("Disallow:");
  const sitemap = readFileSync(path.join(out, "sitemap.xml"), "utf8");
  const locs = sitemap.match(/<loc>[^<]+<\/loc>/g) ?? [];
  expect(locs).toHaveLength(30);
  expect(sitemap).not.toContain("<loc>https://emporobot.com/</loc>");
  expect(sitemap).toContain("<loc>https://emporobot.com/de/</loc>");
  expect(sitemap).toContain("<loc>https://emporobot.com/en/</loc>");
  expect(sitemap).not.toContain("/angebot/d1000000");
  expect(sitemap).toContain("https://emporobot.com/de/impressum/");
  expect(sitemap).toContain("https://emporobot.com/en/impressum/");
  expect(sitemap).toContain("https://emporobot.com/de/datenschutz/");
  expect(sitemap).toContain("https://emporobot.com/en/datenschutz/");
  expect(sitemap).toContain("https://emporobot.com/de/agb/");
  expect(sitemap).toContain("https://emporobot.com/en/agb/");
  expect(sitemap).toContain("https://emporobot.com/de/suche/");
  expect(sitemap).toContain("https://emporobot.com/en/hilfe/");
  expect(sitemap).toContain("https://emporobot.com/de/kontakt/");
  for (const prefix of ["/admin", "/konto", "/anmelden", "/registrieren", "/inserat", "/beispiele", "/anfrage", "/waitlist", "/auth", "/nachrichten", "/karte"]) {
    expect(sitemap, prefix).not.toMatch(new RegExp(`${prefix}(?:/|<)`));
  }
  const imprint = readFileSync(path.join(out, "de", "impressum", "index.html"), "utf8");
  expect(imprint.toLowerCase()).not.toContain("noindex");
  expect(imprint).not.toContain("Entwurf – noch nicht rechtlich geprüft");
  expect(readFileSync(path.join(out, "en", "agb", "index.html"), "utf8").toLowerCase()).not.toContain("noindex");
  expect(head).not.toContain("noindex");
  expect(readFileSync(marker, "utf8")).toContain("ErrorDocument 404 /404.html");
  expect(readFileSync(marker, "utf8")).toContain('X-Robots-Tag "noindex, nofollow"');
  expect(readFileSync(marker, "utf8")).toContain('X-Robots-Tag "noindex, follow"');
  expect(sitemap).not.toMatch(/\/admin(?:\/|<)/);
  const sampleListing = readFileSync(
    path.join(out, "de", "angebot", "d1000000-0000-4000-8000-000000000002", "index.html"),
    "utf8",
  ).toLowerCase();
  expect(sampleListing).toContain("noindex, follow");
  expect(sampleListing).not.toContain("noindex, nofollow");
  expect(readFileSync(path.join(out, "de", "admin", "index.html"), "utf8").toLowerCase()).toContain("noindex");
  expect(readFileSync(path.join(out, "en", "admin", "index.html"), "utf8").toLowerCase()).toContain("noindex");
  const notFound = readFileSync(path.join(out, "404.html"), "utf8");
  expect(notFound.toLowerCase()).toContain("noindex");
  expect(notFound).toContain('href="/de/"');
  expect(notFound).toContain('href="/en/"');
  expect(notFound).toContain(">Zur Startseite</a>");
  expect(notFound).toContain(">Back to the homepage</a>");
  expect(existsSync(path.join(out, "de", "kontakt", "index.html"))).toBe(true);
});
