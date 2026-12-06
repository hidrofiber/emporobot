import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import sitemap, { publicSitemapPaths, sitemapCandidates } from "@/app/sitemap";
import robots from "@/app/robots";
import { routing } from "@/i18n/routing";
import { CATEGORY_ORDER } from "@/lib/catalog";
import {
  isIndexableListing,
  LISTING_SHELL_ROBOTS,
  NOINDEX_ROBOTS,
  PRIVATE_PREFIXES,
  PUBLIC_STATIC_PATHS,
} from "@/lib/indexing";
import { isDraftLegalPath, LEGAL_DRAFT, LEGAL_ROBOTS } from "@/lib/legal/content";
import { publishedSeedListings } from "@/lib/sample-catalog";
import { canonicalUrl, entryMetadata, getSiteUrl, languageAlternates, notFoundMetadata, pageMetadata } from "./site";

const PUBLIC_PATHS = [
  ...PUBLIC_STATIC_PATHS,
  ...CATEGORY_ORDER.map((slug) => `/kategorie/${slug}`),
];

const FUTURE_LISTING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const PRIVATE_PATHS = [
  "/admin",
  "/de/admin/",
  "/en/admin",
  "/konto",
  "/konto/anfragen",
  "/konto/daten",
  "/anmelden",
  "/registrieren",
  "/passwort-vergessen",
  "/passwort-zuruecksetzen",
  "/auth/callback",
  "/nachrichten",
  "/inserat",
  "/waitlist/confirm",
  "/waitlist/unsubscribe",
  "/beispiele",
  "/beispiele/example",
  "/karte",
  "/anfrage/example",
];

test("public pages are indexable and private pages stay noindex", () => {
  expect(LEGAL_DRAFT).toBe(false);
  expect(LEGAL_ROBOTS).toBe("index, follow");
  expect(isDraftLegalPath("/impressum")).toBe(false);
  expect(entryMetadata().robots).toEqual({ index: true, follow: true });
  expect(notFoundMetadata().robots).toEqual(NOINDEX_ROBOTS);

  for (const path of PUBLIC_PATHS) {
    const meta = pageMetadata({ locale: "de", title: "Seite", description: "Öffentlich", path });
    expect(meta.robots, path).toEqual({ index: true, follow: true });
    expect(JSON.stringify(meta.robots), path).not.toContain("noindex");
  }

  for (const path of PRIVATE_PATHS) {
    const meta = pageMetadata({ locale: "en", title: "Private", description: "Private", path });
    expect(meta.robots, path).toEqual(NOINDEX_ROBOTS);
  }

  expect(pageMetadata({ locale: "de", title: "Shell", description: "Shell", path: "/angebot" }).robots).toEqual(
    LISTING_SHELL_ROBOTS,
  );
  expect(isIndexableListing(FUTURE_LISTING)).toBe(true);
  expect(pageMetadata({ locale: "de", title: "Live", description: "Live", path: `/angebot/${FUTURE_LISTING}` }).robots).toEqual({
    index: true,
    follow: true,
  });
  const readable = "/angebot/nordarm-r6-aaaaaaaa";
  expect(pageMetadata({ locale: "de", title: "Nordarm R6", description: "Sechs Achsen", path: readable }).robots).toEqual({
    index: true,
    follow: true,
  });
  expect(pageMetadata({ locale: "de", title: "Nordarm R6", description: "Sechs Achsen", path: readable }).alternates).toMatchObject({
    canonical: "https://emporobot.com/de/angebot/nordarm-r6-aaaaaaaa/",
  });
  expect(publishedSeedListings().length).toBe(24);
  for (const row of publishedSeedListings()) {
    expect(isIndexableListing(row.id), row.id).toBe(false);
    const meta = pageMetadata({ locale: "de", title: row.title, description: "Beispiel", path: `/angebot/${row.id}` });
    expect(meta.robots, row.id).toEqual(LISTING_SHELL_ROBOTS);
  }
});

test("the sitemap lists only locale URLs and robots.txt allows crawlers to read noindex", async () => {
  const entries = await sitemap();
  const urls = entries.map((entry) => entry.url);
  expect(robots()).toEqual({
    rules: { userAgent: "*", allow: "/" },
    sitemap: "https://emporobot.com/sitemap.xml",
  });
  expect(urls).not.toContain("https://emporobot.com/");
  expect(urls).toHaveLength(PUBLIC_PATHS.length * routing.locales.length);
  for (const path of PUBLIC_PATHS) {
    for (const locale of routing.locales) {
      const url = canonicalUrl(locale, path);
      expect(urls, url).toContain(url);
      expect(new URL(url).pathname.startsWith(`/${locale}/`) || new URL(url).pathname === `/${locale}/`, url).toBe(true);
    }
  }
  for (const row of publishedSeedListings()) {
    expect(urls.some((url) => url.includes(`/angebot/${row.id}`)), row.id).toBe(false);
    expect(sitemapCandidates().includes(`/angebot/${row.id}`), row.id).toBe(false);
  }
  expect(sitemapCandidates().includes(`/angebot/${FUTURE_LISTING}`)).toBe(false);
  for (const prefix of PRIVATE_PREFIXES) {
    const leaked = urls.filter((url) => {
      const pathname = new URL(url).pathname;
      return pathname.includes(`${prefix}/`) || pathname.replace(/\/$/, "").endsWith(prefix);
    });
    expect(leaked, prefix).toEqual([]);
  }
  expect(publicSitemapPaths(["", "/impressum", "/admin", "/konto", "/angebot", "/suche", `/angebot/${publishedSeedListings()[0]?.id}`])).toEqual([
    "",
    "/impressum",
    "/suche",
  ]);
  expect(entries.every((entry) => /^https:\/\/emporobot\.com\/(de|en)\//.test(entry.url))).toBe(true);
});

test("the GitHub Pages build is noindex and ships no emporobot sitemap", async () => {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const base = process.env.NEXT_PUBLIC_BASE_PATH;
  process.env.NEXT_PUBLIC_SITE_URL = "https://hidrofiber.github.io/emporobot";
  process.env.NEXT_PUBLIC_BASE_PATH = "/emporobot";
  try {
    expect(await sitemap()).toEqual([]);
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(entryMetadata().robots).toEqual(NOINDEX_ROBOTS);
    for (const path of ["", "/suche", "/kategorie/humanoid", "/impressum", "/hilfe", "/angebot/nordarm-r6-aaaaaaaa"]) {
      const meta = pageMetadata({ locale: "de", title: "Pages", description: "Vorschau", path });
      expect(meta.robots, path).toEqual(NOINDEX_ROBOTS);
    }
  } finally {
    if (site === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = site;
    if (base === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
    else process.env.NEXT_PUBLIC_BASE_PATH = base;
  }
});

test.skipIf(process.env.REQUIRE_PAGES_EXPORT !== "1")("the Pages export files stay noindex", () => {
  const robotsFile = readFileSync("out/robots.txt", "utf8");
  expect(robotsFile).toContain("Disallow: /");
  expect(robotsFile).not.toContain("Sitemap:");
  expect(robotsFile).not.toContain("emporobot.com");
  if (existsSync("out/sitemap.xml")) {
    const xml = readFileSync("out/sitemap.xml", "utf8");
    expect(xml).not.toContain("emporobot.com");
    expect(xml).not.toContain("github.io");
  }
  expect(readFileSync("out/de/index.html", "utf8").toLowerCase()).toContain("noindex");
  expect(readFileSync("out/de/impressum/index.html", "utf8").toLowerCase()).toContain("noindex");
  expect(readFileSync("out/index.html", "utf8").toLowerCase()).toContain("noindex");
});

test("canonical and hreflang stay on emporobot.com when the build URL is GitHub Pages", () => {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const base = process.env.NEXT_PUBLIC_BASE_PATH;
  process.env.NEXT_PUBLIC_SITE_URL = "https://hidrofiber.github.io/emporobot";
  process.env.NEXT_PUBLIC_BASE_PATH = "/emporobot";
  try {
    expect(getSiteUrl()).toBe("https://hidrofiber.github.io/emporobot");
    expect(canonicalUrl("de", "/kontakt")).toBe("https://emporobot.com/de/kontakt/");
    const meta = pageMetadata({
      locale: "en",
      title: "Kontakt",
      description: "Kontakt",
      path: "/kontakt",
    });
    expect(meta.alternates).toEqual({
      canonical: "https://emporobot.com/en/kontakt/",
      languages: {
        de: "https://emporobot.com/de/kontakt/",
        en: "https://emporobot.com/en/kontakt/",
        "x-default": "https://emporobot.com/en/kontakt/",
      },
    });
  } finally {
    if (site === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = site;
    if (base === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
    else process.env.NEXT_PUBLIC_BASE_PATH = base;
  }
});

test("x-default follows the English homepage, including the sitemap helper", () => {
  expect(languageAlternates()).toEqual({
    de: "https://emporobot.com/de/",
    en: "https://emporobot.com/en/",
    "x-default": "https://emporobot.com/en/",
  });
  expect(languageAlternates("/kontakt")["x-default"]).toBe("https://emporobot.com/en/kontakt/");
  expect(entryMetadata().alternates?.languages).toEqual(languageAlternates());
  const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8");
  expect(sitemap).toContain("languageAlternates(path)");
  expect(sitemap).not.toContain("/de${path}");
});

test("the global not-found page has a metadata base and stays noindex", () => {
  const meta = notFoundMetadata();
  expect(meta.metadataBase).toBeInstanceOf(URL);
  expect(String(meta.metadataBase).startsWith("http")).toBe(true);
  expect(meta.robots).toEqual(NOINDEX_ROBOTS);
});
