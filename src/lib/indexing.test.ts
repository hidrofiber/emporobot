import { expect, test } from "vitest";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { notFoundMetadata, pageMetadata } from "./site";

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
  expect(robots().rules).toEqual({ userAgent: "*", allow: "/" });
});

test("the global not-found page has a metadata base", () => {
  const meta = notFoundMetadata();
  expect(meta.metadataBase).toBeInstanceOf(URL);
  expect(String(meta.metadataBase).startsWith("http")).toBe(true);
});
