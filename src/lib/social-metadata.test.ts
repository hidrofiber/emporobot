import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { entryMetadata, pageMetadata } from "./site";

function pngSize(file: string) {
  const bytes = readFileSync(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function imageOf(images: unknown) {
  const first = Array.isArray(images) ? images[0] : images;
  if (!first || typeof first === "string" || !("url" in first)) throw new Error("missing social image");
  return first as { url: string; width?: number; height?: number; alt?: string };
}

function withSite(siteUrl: string | undefined, basePath: string | undefined, run: () => void) {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const base = process.env.NEXT_PUBLIC_BASE_PATH;
  if (siteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = siteUrl;
  if (basePath === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
  else process.env.NEXT_PUBLIC_BASE_PATH = basePath;
  try {
    run();
  } finally {
    if (site === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = site;
    if (base === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
    else process.env.NEXT_PUBLIC_BASE_PATH = base;
  }
}

test("social cards are 1200 by 630", () => {
  const root = process.cwd();
  for (const file of [
    "src/app/opengraph-image.png",
    "src/app/twitter-image.png",
    "public/opengraph-image-en.png",
    "public/twitter-image-en.png",
  ]) {
    expect(pngSize(path.join(root, file)), file).toEqual({ width: 1200, height: 630 });
  }
});

test("root and english pages use the english social card", () => {
  withSite(undefined, undefined, () => {
    const root = entryMetadata();
    expect(root.title).toBe(en.meta.title);
    expect(root.description).toBe(en.meta.description);
    expect(root.openGraph).toMatchObject({
      title: en.meta.title,
      description: en.meta.description,
      locale: "en_US",
      url: "https://emporobot.com/",
    });
    const rootOg = imageOf(root.openGraph && "images" in root.openGraph ? root.openGraph.images : undefined);
    const rootTw = imageOf(root.twitter && "images" in root.twitter ? root.twitter.images : undefined);
    expect(rootOg).toMatchObject({
      url: "https://emporobot.com/opengraph-image-en.png",
      width: 1200,
      height: 630,
      alt: "Emporobot — Buy and sell robots. New and used.",
    });
    expect(rootTw.url).toBe("https://emporobot.com/twitter-image-en.png");
    expect(root.twitter).toMatchObject({ title: en.meta.title, description: en.meta.description });

    const page = pageMetadata({
      locale: "en",
      title: "Contact",
      description: en.meta.description,
      path: "/kontakt",
    });
    expect(page.openGraph).toMatchObject({
      title: "Contact",
      description: en.meta.description,
      locale: "en_US",
      alternateLocale: ["de_DE"],
    });
    expect(imageOf(page.openGraph && "images" in page.openGraph ? page.openGraph.images : undefined).url).toBe(
      "https://emporobot.com/opengraph-image-en.png",
    );
    expect(page.twitter).toMatchObject({
      title: "Contact",
      description: en.meta.description,
    });
    expect(imageOf(page.twitter && "images" in page.twitter ? page.twitter.images : undefined).url).toBe(
      "https://emporobot.com/twitter-image-en.png",
    );
  });
});

test("german pages keep the german social card", () => {
  withSite(undefined, undefined, () => {
    const page = pageMetadata({
      locale: "de",
      title: "Kontakt",
      description: de.meta.description,
      path: "/kontakt",
    });
    expect(page.openGraph).toMatchObject({
      title: "Kontakt",
      description: de.meta.description,
      locale: "de_DE",
      alternateLocale: ["en_US"],
    });
    const og = imageOf(page.openGraph && "images" in page.openGraph ? page.openGraph.images : undefined);
    const tw = imageOf(page.twitter && "images" in page.twitter ? page.twitter.images : undefined);
    expect(og.url).toBe("https://emporobot.com/opengraph-image.png");
    expect(og.alt).toBe("Emporobot — Roboter kaufen und verkaufen. Neu und gebraucht.");
    expect(tw.url).toBe("https://emporobot.com/twitter-image.png");
    expect(page.twitter).toMatchObject({ title: "Kontakt", description: de.meta.description });
  });
});

test("social image URLs keep the pages base path", () => {
  withSite("https://hidrofiber.github.io/emporobot", "/emporobot", () => {
    const english = pageMetadata({ locale: "en", title: "Contact", description: "Contact", path: "/kontakt" });
    const german = pageMetadata({ locale: "de", title: "Kontakt", description: "Kontakt", path: "/kontakt" });
    expect(imageOf(english.openGraph && "images" in english.openGraph ? english.openGraph.images : undefined).url).toBe(
      "https://hidrofiber.github.io/emporobot/opengraph-image-en.png",
    );
    expect(imageOf(english.twitter && "images" in english.twitter ? english.twitter.images : undefined).url).toBe(
      "https://hidrofiber.github.io/emporobot/twitter-image-en.png",
    );
    expect(imageOf(german.openGraph && "images" in german.openGraph ? german.openGraph.images : undefined).url).toBe(
      "https://hidrofiber.github.io/emporobot/opengraph-image.png",
    );
    expect(imageOf(german.twitter && "images" in german.twitter ? german.twitter.images : undefined).url).toBe(
      "https://hidrofiber.github.io/emporobot/twitter-image.png",
    );
    expect(english.alternates).toMatchObject({ canonical: "https://emporobot.com/en/kontakt/" });
  });
});
