import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { stripEditorial } from "@/lib/legal/render";

type Doc = "privacy" | "terms" | "imprint";

const FILES: Record<"de" | "en", Record<Doc, string>> = {
  de: {
    privacy: "datenschutz.md",
    terms: "agb.md",
    imprint: "impressum.md",
  },
  en: {
    privacy: "datenschutz.en.md",
    terms: "agb.en.md",
    imprint: "impressum.en.md",
  },
};

function visible(name: string) {
  const text = readFileSync(path.join(process.cwd(), "content", "legal", name), "utf8");
  return stripEditorial(text);
}

function headingNumbers(text: string) {
  const top: number[] = [];
  const sub = new Map<number, number[]>();
  for (const line of text.split("\n")) {
    const heading = /^(#{2,3}) (\d+(?:\.\d+)?)[.\s]/.exec(line);
    if (!heading) continue;
    const level = heading[1].length;
    const value = heading[2];
    if (level === 2) {
      top.push(Number(value));
    } else {
      const [parent, child] = value.split(".").map(Number);
      const list = sub.get(parent) ?? [];
      list.push(child);
      sub.set(parent, list);
    }
  }
  return { top, sub };
}

function sectionIds(text: string) {
  const ids = new Set<string>();
  for (const line of text.split("\n")) {
    const heading = /^#{2,3} (\d+(?:\.\d+)?[a-z]?)\b/.exec(line);
    if (heading) ids.add(heading[1]);
    const clause = /^(\d+(?:\.\d+)?[a-z]?)\s/.exec(line);
    if (clause) ids.add(clause[1]);
  }
  return ids;
}

function hasSection(ids: Set<string>, ref: string) {
  return ids.has(ref);
}

function referenceTarget(before: string, locale: "de" | "en", own: "privacy" | "terms") {
  const tail = before.trimEnd();
  if (locale === "de" && tail.endsWith("Datenschutzerklärung,")) return "privacy";
  if (locale === "en" && tail.endsWith("Privacy Policy,")) return "privacy";
  if (locale === "de" && tail.endsWith("Nutzungsbedingungen,")) return "terms";
  if (locale === "en" && tail.endsWith("Terms of Use,")) return "terms";
  return own;
}

test("privacy and terms headings are numbered without gaps", () => {
  for (const locale of ["de", "en"] as const) {
    for (const doc of ["privacy", "terms"] as const) {
      const { top, sub } = headingNumbers(visible(FILES[locale][doc]));
      expect(top, `${locale} ${doc}`).toEqual(Array.from({ length: top.length }, (_, index) => index + 1));
      for (const [parent, children] of sub) {
        expect(children, `${locale} ${doc} ${parent}`).toEqual(
          Array.from({ length: children.length }, (_, index) => index + 1),
        );
        expect(top, `${locale} ${doc} parent ${parent}`).toContain(parent);
      }
    }
  }
});

test("visible cross-references point at an existing section", () => {
  for (const locale of ["de", "en"] as const) {
    const privacy = visible(FILES[locale].privacy);
    const terms = visible(FILES[locale].terms);
    const imprint = visible(FILES[locale].imprint);
    const privacyIds = sectionIds(privacy);
    const termsIds = sectionIds(terms);
    const word = locale === "de" ? "Abschnitt" : "Section";

    const check = (text: string, label: string, own: "privacy" | "terms") => {
      const pattern = new RegExp(`${word} (\\d+(?:\\.\\d+)?[a-z]?)`, "g");
      for (const match of text.matchAll(pattern)) {
        const ref = match[1];
        const before = text.slice(Math.max(0, match.index! - 80), match.index);
        const after = text.slice(match.index! + match[0].length, match.index! + match[0].length + 48);
        if (/German|TDDDG|BDSG|UWG|HGB|AO\b|BGB|Fiscal|Commercial|Media|VAT|Price|MStV|DDG/.test(after)) {
          continue;
        }
        const target = referenceTarget(before, locale, own);
        const ids = target === "terms" ? termsIds : privacyIds;
        expect(hasSection(ids, ref), `${label} ${word} ${ref}`).toBe(true);
      }
    };

    check(privacy, `${locale} privacy`, "privacy");
    check(terms, `${locale} terms`, "terms");
    check(imprint, `${locale} imprint`, "terms");
  }
});

test("AGB citations of the privacy policy use an existing privacy section", () => {
  for (const locale of ["de", "en"] as const) {
    const privacyIds = sectionIds(visible(FILES[locale].privacy));
    const terms = visible(FILES[locale].terms);
    const pattern =
      locale === "de"
        ? /Datenschutzerklärung, Abschnitt (\d+(?:\.\d+)?)/g
        : /Privacy Policy, Section (\d+(?:\.\d+)?)/g;
    const refs = [...terms.matchAll(pattern)].map((match) => match[1]);
    for (const ref of refs) {
      expect(privacyIds.has(ref), `${locale} privacy section ${ref}`).toBe(true);
    }
    expect(privacyIds.has("4.2"), locale).toBe(true);
    expect(privacyIds.has("4.9"), locale).toBe(false);
    expect(referenceTarget("Einzelheiten in der Datenschutzerklärung,", "de", "terms")).toBe("privacy");
    expect(referenceTarget("details in the Privacy Policy,", "en", "terms")).toBe("privacy");
  }
});
