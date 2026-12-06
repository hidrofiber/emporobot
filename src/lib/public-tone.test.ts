import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import de from "../../messages/de.json";

const ALLOWED = [
  "Sie ersetzen keinen Kaufvertrag.",
  "Sie ist endgültig und folgt Artikel 17 DSGVO.",
];

const FORMAL = /\b(Sie|Ihnen|Ihr|Ihre|Ihrem|Ihren|Ihrer|Ihres)\b/;

function walk(value: unknown, path: string, hits: string[]) {
  if (typeof value === "string") {
    let text = value;
    for (const phrase of ALLOWED) text = text.split(phrase).join("");
    if (FORMAL.test(text)) hits.push(`${path}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, hits));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`, hits);
  }
}

test("public German messages use du", () => {
  const hits: string[] = [];
  walk(de, "de", hits);
  expect(hits).toEqual([]);
});

const PUBLIC_SOURCES = [
  "src/components/public-report-form.tsx",
  "src/components/seller-notice.tsx",
  "src/components/listing-wizard.tsx",
  "src/components/account-screen.tsx",
  "src/lib/reports/public-report.ts",
  "src/lib/reports/mail.ts",
];

test("new public German surfaces use du", () => {
  const hits: string[] = [];
  for (const file of PUBLIC_SOURCES) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      let text = line;
      for (const phrase of ALLOWED) text = text.split(phrase).join("");
      if (FORMAL.test(text)) hits.push(`${file}:${index + 1}: ${line.trim()}`);
    });
  }
  expect(hits).toEqual([]);
});

test("the blocked dealer switch is an informal hint", () => {
  const account = readFileSync("src/components/account-screen.tsx", "utf8");
  expect(account).toContain(
    "Solange ein Inserat „zzgl. MwSt.“ hat, bleibt dein Konto ein Händlerkonto. Stelle zuerst die Preisangabe in diesen Inseraten um.",
  );
  expect(account).toContain('className="fhint"');
  expect(account).not.toMatch(/className="ferr"[^>]*>\s*\{plusVatSwitchHint/);
  const wizard = readFileSync("src/components/listing-wizard.tsx", "utf8");
  expect(wizard).toContain("Bitte wähle eine andere Angabe.");
  expect(wizard).not.toContain("wählen Sie");
});
