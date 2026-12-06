import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import sitemap, { publicSitemapPaths, sitemapCandidates } from "@/app/sitemap";
import robots from "@/app/robots";
import { routing } from "@/i18n/routing";
import { CATEGORY_ORDER } from "@/lib/catalog";
import {
  isRobotsDisallowed,
  NOINDEX_ROBOTS,
  PRIVATE_PREFIXES,
  PUBLIC_STATIC_PATHS,
  robotsDisallowPaths,
} from "@/lib/indexing";
import { isDraftLegalPath, LEGAL_DRAFT, LEGAL_ROBOTS } from "@/lib/legal/content";
import { publishedSeedListings } from "@/lib/sample-catalog";
import { canonicalUrl, entryMetadata, getSiteUrl, languageAlternates, notFoundMetadata, pageMetadata } from "./site";

const PUBLIC_PATHS = [
  ...PUBLIC_STATIC_PATHS,
  ...CATEGORY_ORDER.map((slug) => `/kategorie/${slug}`),
  ...publishedSeedListings().map((row) => `/angebot/${row.id}`),
];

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

  expect(pageMetadata({ locale: "de", title: "Shell", description: "Shell", path: "/angebot" }).robots).toEqual({
    index: false,
    follow: true,
  });
});

test("the sitemap lists only public URLs and robots.txt blocks private paths", () => {
  const entries = sitemap();
  const urls = entries.map((entry) => entry.url);
  expect(robots().sitemap).toBe("https://emporobot.com/sitemap.xml");
  expect(robots().rules).toEqual({ userAgent: "*", allow: "/", disallow: robotsDisallowPaths() });

  expect(urls).toContain("https://emporobot.com/");
  for (const path of PUBLIC_PATHS) {
    for (const locale of routing.locales) {
      const url = canonicalUrl(locale, path);
      expect(urls, url).toContain(url);
      expect(url.startsWith("https://emporobot.com/"), url).toBe(true);
      expect(isRobotsDisallowed(new URL(url).pathname), url).toBe(false);
    }
  }

  expect(urls.some((url) => url.endsWith("/de/angebot/"))).toBe(false);
  expect(urls.some((url) => url.endsWith("/en/angebot/"))).toBe(false);
  for (const prefix of PRIVATE_PREFIXES) {
    const leaked = urls.filter((url) => {
      const pathname = new URL(url).pathname;
      return pathname.includes(`${prefix}/`) || pathname.replace(/\/$/, "").endsWith(prefix);
    });
    expect(leaked, prefix).toEqual([]);
    for (const locale of routing.locales) {
      expect(isRobotsDisallowed(`/${locale}${prefix}`), `${locale}${prefix}`).toBe(true);
      expect(isRobotsDisallowed(`/${locale}${prefix}/`), `${locale}${prefix}/`).toBe(true);
    }
  }

  expect(isRobotsDisallowed("/de/kontakt/")).toBe(false);
  expect(isRobotsDisallowed("/en/kategorie/humanoid/")).toBe(false);
  expect(isRobotsDisallowed("/de/konto/")).toBe(true);
  expect(isRobotsDisallowed("/de/karte/")).toBe(true);
  expect(publicSitemapPaths(["", "/impressum", "/admin", "/konto", "/angebot", "/suche"])).toEqual(["", "/impressum", "/suche"]);
  expect(sitemapCandidates().some((path) => path.startsWith("/beispiele") || path.startsWith("/inserat"))).toBe(false);
  expect(entries.every((entry) => entry.url.startsWith("https://emporobot.com/"))).toBe(true);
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
