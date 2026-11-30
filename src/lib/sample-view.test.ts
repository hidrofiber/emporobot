import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { SampleCatalogue } from "@/components/sample-catalogue";
import { buildSampleCards } from "./sample-cards";
import type { CatalogueCopy } from "./sample-view";

function copy(messages: typeof de): CatalogueCopy {
  return {
    banner: messages.sample.banner,
    detail: messages.sample.detail,
    title: messages.sample.title,
    intro: messages.sample.intro,
    back: messages.sample.back,
    seller: messages.sample.seller,
    approx: messages.sample.approx,
  };
}

test("the german catalogue html shows the sample banner and only published listings", () => {
  const html = renderToStaticMarkup(
    createElement(SampleCatalogue, { locale: "de", copy: copy(de), cards: buildSampleCards("de") }),
  );
  expect(de.sample.banner).toBe("Beispieldaten");
  expect(html).toContain('data-sample-banner=""');
  expect(html).toContain("Beispieldaten");
  expect(html).toContain("Keine EZB-Kurse");
  expect(html).toContain("Nebelwerk Gelenkarm");
  expect(html).toContain("Humanoide");
  expect(html).toContain("cond-meter");
  expect(html).toContain('aria-label="Merken"');
  expect(html).toContain("Nebelwerk Gelenkarm, Beispielbild, Highlight");
  expect(html).toContain('preserveAspectRatio="xMidYMid meet"');
  expect(html).not.toContain(">humanoid<");
  expect(html).not.toContain("Graupelzange Ersatz");
  expect(html).not.toContain("Nebeldock Prototyp");
  expect(html).not.toContain("Rauhspindel Stillstand");
  expect(html.match(/data-sample-listing=""/g)).toHaveLength(24);
});

test("the english catalogue html shows the sample data banner", () => {
  const html = renderToStaticMarkup(
    createElement(SampleCatalogue, { locale: "en", copy: copy(en), cards: buildSampleCards("en") }),
  );
  expect(en.sample.banner).toBe("Sample data");
  expect(html).toContain('data-sample-banner=""');
  expect(html).toContain("Sample data");
  expect(html).toContain("Not ECB rates");
  expect(html).toContain("Nebelwerk Gelenkarm");
  expect(html).toContain("Humanoids");
  expect(html).toContain('aria-label="Save"');
  expect(html).toContain("Nebelwerk Gelenkarm, Sample image, Highlight");
  expect(html).not.toContain("Graupelzange Ersatz");
  expect(html).not.toContain("Rauhspindel Stillstand");
});
