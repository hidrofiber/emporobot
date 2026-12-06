import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import sitemap, { publicSitemapPaths } from "@/app/sitemap";
import robots from "@/app/robots";
import { isDraftLegalPath, LEGAL_DRAFT, LEGAL_ROBOTS } from "@/lib/legal/content";
import { canonicalUrl, entryMetadata, getSiteUrl, languageAlternates, notFoundMetadata, pageMetadata } from "./site";

test("sample pages are kept out of the index", () => {
  for (const path of ["", "/suche", "/angebot/example", "/anfrage/example", "/inserat", "/karte"]) {
    const meta = pageMetadata({
      locale: "de",
      title: "Beispiel",
      description: "Beispieldaten",
      path,
    });
    expect(meta.robots).toEqual({ index: false, follow: false });
  }
});

test("sitemap leaves out pages that ask not to be indexed", () => {
  const urls = sitemap().map((entry) => entry.url);
  expect(urls).toEqual([]);
  expect(urls.some((url) => url.endsWith("/de/"))).toBe(false);
  expect(urls.some((url) => url.includes("/beispiele"))).toBe(false);
  expect(urls.some((url) => url.includes("/suche"))).toBe(false);
  expect(urls.some((url) => url.includes("/angebot"))).toBe(false);
  expect(urls.some((url) => url.includes("/inserat"))).toBe(false);
  expect(urls.some((url) => /\/(impressum|datenschutz|agb)\//.test(url))).toBe(false);
  expect(robots().rules).toEqual({ userAgent: "*", allow: "/", disallow: ["/admin", "/*/admin"] });
  expect(urls.some((url) => url.includes("/admin"))).toBe(false);
  expect(robots().sitemap).toBe("https://emporobot.com/sitemap.xml");
});

test("draft legal pages stay noindex and out of the sitemap", () => {
  expect(LEGAL_DRAFT).toBe(true);
  expect(LEGAL_ROBOTS).toBe(LEGAL_DRAFT ? "noindex" : "index, follow");
  for (const path of ["/impressum", "/impressum/", "/datenschutz", "/agb"]) {
    expect(isDraftLegalPath(path), path).toBe(true);
  }
  expect(isDraftLegalPath("/kontakt")).toBe(false);
  expect(publicSitemapPaths(["", "/impressum", "/datenschutz", "/agb", "/suche"])).toEqual(["", "/suche"]);
  expect(publicSitemapPaths(["/admin", "/admin/", "/de/admin", "/en/admin/"])).toEqual([]);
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

test("the global not-found page has a metadata base", () => {
  const meta = notFoundMetadata();
  expect(meta.metadataBase).toBeInstanceOf(URL);
  expect(String(meta.metadataBase).startsWith("http")).toBe(true);
});
