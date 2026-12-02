import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";

const out = path.join(process.cwd(), "out");
const home = path.join(out, "index.html");
const required = process.env.REQUIRE_SOCIAL_EXPORT === "1";

function pngSize(file: string) {
  const bytes = readFileSync(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function decode(value: string) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&#39;", "'")
    .replace(/&#(\d+);/g, (_, digits: string) => String.fromCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, digits: string) => String.fromCodePoint(Number.parseInt(digits, 16)));
}

function metaValues(html: string, attr: "property" | "name", key: string) {
  const values: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!new RegExp(`\\b${attr}=["']${key}["']`).test(tag)) continue;
    const content = tag.match(/\bcontent=["']([^"']*)["']/);
    if (content?.[1]) values.push(decode(content[1]));
  }
  return values;
}

function expectCard(
  file: string,
  copy: { title: string; description: string; locale: "en_US" | "de_DE"; image: "en" | "de" },
) {
  const html = readFileSync(file, "utf8");
  const ogImage = copy.image === "en" ? "opengraph-image-en.png" : "opengraph-image.png";
  const twImage = copy.image === "en" ? "twitter-image-en.png" : "twitter-image.png";
  const otherOg = copy.image === "en" ? "opengraph-image.png" : "opengraph-image-en.png";
  const otherTw = copy.image === "en" ? "twitter-image.png" : "twitter-image-en.png";

  expect(metaValues(html, "property", "og:title"), file).toEqual([copy.title]);
  expect(metaValues(html, "property", "og:description"), file).toEqual([copy.description]);
  expect(metaValues(html, "property", "og:locale"), file).toEqual([copy.locale]);
  expect(metaValues(html, "name", "twitter:title"), file).toEqual([copy.title]);
  expect(metaValues(html, "name", "twitter:description"), file).toEqual([copy.description]);

  const og = metaValues(html, "property", "og:image");
  const twitter = metaValues(html, "name", "twitter:image");
  expect(og, file).toHaveLength(1);
  expect(twitter, file).toHaveLength(1);
  expect(og[0], file).toMatch(new RegExp(`/${ogImage}$`));
  expect(twitter[0], file).toMatch(new RegExp(`/${twImage}$`));
  expect(og[0]?.includes(otherOg), file).toBe(false);
  expect(twitter[0]?.includes(otherTw), file).toBe(false);
  expect(og[0]?.startsWith("https://"), file).toBe(true);

  const pages = og[0]?.includes("hidrofiber.github.io") ?? false;
  if (pages) {
    expect(og[0], file).toContain("/emporobot/");
    expect(twitter[0], file).toContain("/emporobot/");
  } else {
    expect(og[0], file).toMatch(/^https:\/\/emporobot\.com\//);
    expect(twitter[0], file).toMatch(/^https:\/\/emporobot\.com\//);
    expect(og[0], file).not.toContain("/emporobot/");
  }

  const alt = copy.image === "en" ? "Buy and sell robots." : "Roboter kaufen und verkaufen.";
  expect(metaValues(html, "property", "og:image:alt").join(" "), file).toContain(alt);
  expect(metaValues(html, "name", "twitter:image:alt").join(" "), file).toContain(alt);
  expect(metaValues(html, "property", "og:image:width"), file).toEqual(["1200"]);
  expect(metaValues(html, "property", "og:image:height"), file).toEqual(["630"]);
}

test.skipIf(!required && !existsSync(home))("the static export serves locale social cards at 1200×630", () => {
  if (!existsSync(home)) throw new Error("out/index.html fehlt. Zuerst npm run build.");

  expectCard(home, {
    title: en.meta.title,
    description: en.meta.description,
    locale: "en_US",
    image: "en",
  });
  expectCard(path.join(out, "en", "index.html"), {
    title: en.meta.homeTitle,
    description: en.meta.description,
    locale: "en_US",
    image: "en",
  });
  expectCard(path.join(out, "en", "kontakt", "index.html"), {
    title: "Contact",
    description: "Message to support@emporobot.com through your own email program. Nothing is stored.",
    locale: "en_US",
    image: "en",
  });
  expectCard(path.join(out, "de", "index.html"), {
    title: de.meta.homeTitle,
    description: de.meta.description,
    locale: "de_DE",
    image: "de",
  });
  expectCard(path.join(out, "de", "kontakt", "index.html"), {
    title: "Kontakt",
    description: "Nachricht an support@emporobot.com über das eigene E-Mail-Programm. Es wird nichts gespeichert.",
    locale: "de_DE",
    image: "de",
  });

  for (const file of ["opengraph-image.png", "twitter-image.png", "opengraph-image-en.png", "twitter-image-en.png"]) {
    const image = path.join(out, file);
    expect(existsSync(image), file).toBe(true);
    expect(pngSize(image), file).toEqual({ width: 1200, height: 630 });
  }
});
