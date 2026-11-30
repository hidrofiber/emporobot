import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { ListingGallery, nextGalleryIndex } from "./listing-gallery";

const frames = ["<svg>a</svg>", "<svg>b</svg>", "<svg>c</svg>", "<svg>d</svg>", "<svg>e</svg>"];

test("gallery keys move between the five frames", () => {
  expect(nextGalleryIndex(0, "ArrowRight", 5)).toBe(1);
  expect(nextGalleryIndex(0, "ArrowDown", 5)).toBe(1);
  expect(nextGalleryIndex(0, "ArrowLeft", 5)).toBe(4);
  expect(nextGalleryIndex(4, "ArrowRight", 5)).toBe(0);
  expect(nextGalleryIndex(2, "Home", 5)).toBe(0);
  expect(nextGalleryIndex(2, "End", 5)).toBe(4);
  expect(nextGalleryIndex(2, "Enter", 5)).toBeNull();
});

test("the gallery markup starts on the first frame and marks it pressed", () => {
  const html = renderToStaticMarkup(
    createElement(ListingGallery, {
      main: frames,
      thumbs: frames,
      exampleLabel: "Beispielbild",
      groupLabel: "Ansichten",
    }),
  );
  expect(html).toContain("1 / 5");
  expect(html).toContain('aria-pressed="true"');
  expect(html.match(/<button/g)).toHaveLength(5);
  expect(html).toContain('role="group"');
  expect(html).toContain("gal-view-1");
  expect(html).toContain("gal-count");
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toContain("aria-live");
  expect(html.match(/aria-label="\d+ \/ 5"/g)).toHaveLength(5);
});

test("unavailable copy states the fact and does not promise a date", () => {
  expect(de.nav.soon).toBe("Noch nicht verfügbar");
  expect(de.footer.soon).toBe("Noch nicht verfügbar");
  expect(en.nav.soon).toBe("Not available yet");
  expect(en.footer.soon).toBe("Not available yet");
  expect(de.hero.lead).toContain("feste Zustandsstufen und Selbstauskunft");
  expect(de.hero.lead).not.toContain("Prüfung");
  expect(de.steps.items.read.title).toBe("Zustand und Selbstauskunft lesen");
  expect(en.steps.items.read.title).toBe("Read condition and self-declaration");
  expect(de.trust.items.report.text).toContain("noch nicht verfügbar");
  expect(de.trust.items.report.text).not.toMatch(/später|demnächst/i);
  for (const messages of [de, en]) {
    expect(JSON.stringify(messages)).not.toMatch(/Demnächst|Coming soon/);
  }
});
