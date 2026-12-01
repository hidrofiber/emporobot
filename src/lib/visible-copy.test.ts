import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();

function source(file: string) {
  return readFileSync(path.join(root, file), "utf8");
}

test("the revised homepage and step lines stay in components no route renders", () => {
  const pages = source("src/app/(site)/[locale]/(public)/page.tsx");
  expect(pages).toContain("MarketplaceHome");
  expect(pages).not.toContain("Hero");
  expect(pages).not.toContain("StepList");
  expect(pages).not.toContain("TrustSection");
  const home = source("src/components/marketplace-home.tsx");
  expect(home).not.toContain("@/components/hero");
  expect(home).not.toContain("@/components/step-list");
  expect(home).not.toContain("@/components/trust-section");
  expect(home).toContain('t("lead")');
});

test("rendered product copy does not promise that Emporobot inspects", () => {
  const files = [
    "src/components/marketplace-home.tsx",
    "src/components/listing-wizard.tsx",
    "src/components/inquiry-form.tsx",
    "src/app/(site)/[locale]/(public)/angebot/[slug]/page.tsx",
    "messages/de.json",
    "messages/en.json",
  ];
  const joined = files.map(source).join("\n");
  expect(joined).not.toMatch(/durch Prüfung, nicht durch Versprechen/);
  expect(joined).not.toMatch(/Zustand und Prüfung lesen/);
  expect(joined).not.toMatch(/Partner-Inspektion demnächst/);
  expect(joined).not.toMatch(/Treuhandlösung kommt später/);
  expect(joined).not.toMatch(/Coming soon|Demnächst/);
  expect(source("src/components/listing-wizard.tsx")).toContain("Emporobot prüft das Gerät nicht selbst");
  expect(source("src/components/listing-wizard.tsx")).toContain("keine Prüfung durch Emporobot");
  expect(source("src/components/listing-wizard.tsx")).toContain("noch nicht verfügbar");
  expect(source("src/app/(site)/[locale]/(public)/angebot/[slug]/page.tsx")).toContain(
    "Partner-Inspektion: noch nicht verfügbar",
  );
  expect(source("messages/de.json")).toContain(
    "Roboter finden, vergleichen und direkt beim Verkäufer anfragen.",
  );
});
