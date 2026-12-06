import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { illustrationMarkup } from "./robot-art";
import { SearchStaticList } from "./search-static";
import { toSearchCard } from "@/lib/search-hits";
import { publishedSeedListings, seedToListing, type ConditionCode } from "@/lib/sample-catalog";

const condition = {
  new: "Neu",
  like_new: "Wie neu",
  good_used: "Gut gebraucht",
  used_visible_wear: "Gebrauchsspuren",
  for_parts: "Für Teile",
} satisfies Record<ConditionCode, string>;

test("the search fallback lists every sample offer instead of a loading line", () => {
  const hits = publishedSeedListings().map((row, index) => {
    const listing = seedToListing(row);
    return toSearchCard(listing, index, illustrationMarkup(listing.art, `s-${listing.id}`));
  });
  const html = renderToStaticMarkup(
    createElement(SearchStaticList, {
      hits,
      locale: "de",
      basePath: "/emporobot",
      labels: {
        heading: "Suche",
        count: "24 veröffentlichte Beispielangebote",
        note: "Alle Beispielangebote. Filter, Sortierung und der Suchbegriff gelten, sobald die Seite interaktiv ist.",
        home: "Startseite",
        breadcrumb: "Brotkrumen",
        exampleImage: "Beispielbild",
        sampleBadge: "Beispiel",
        condition,
      },
    }),
  );
  expect(html).toContain('data-search-static=""');
  expect(html).toContain("Alle Beispielangebote");
  expect(html).not.toContain("Angebote werden geladen");
  expect(html).toContain("/emporobot/de/angebot/");
  expect(html).toContain("Nebelwerk Gelenkarm, Beispielbild");
  expect(html.match(/<article/g)).toHaveLength(24);
  expect(html.match(/class="sample-badge"/g)).toHaveLength(24);
  expect(html).toContain("Beispiel");
});

test("the highlight illustration is fitted whole instead of cropped", () => {
  expect(illustrationMarkup("arm", "highlight", { fit: "meet" })).toContain('preserveAspectRatio="xMidYMid meet"');
  expect(illustrationMarkup("arm", "plain")).toContain('preserveAspectRatio="xMidYMid slice"');
});
