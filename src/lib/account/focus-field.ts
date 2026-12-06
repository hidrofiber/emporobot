import type { TraderIssues } from "@/lib/traders/fields";

const TRADER_FIELDS: Array<[keyof TraderIssues, string]> = [
  ["country", "country"],
  ["legalName", "company"],
  ["legalForm", "legal-form"],
  ["street", "street"],
  ["postalCode", "postal"],
  ["city", "city"],
  ["email", "trader-email"],
  ["phone", "phone"],
  ["lawfulGoods", "lawful-goods"],
];

export function firstInvalidAccountField(missingName: boolean, problems: TraderIssues) {
  if (missingName) return "display-name";
  return TRADER_FIELDS.find(([key]) => problems[key])?.[1] ?? null;
}

export function focusInvalidAccountField(missingName: boolean, problems: TraderIssues) {
  const id = firstInvalidAccountField(missingName, problems);
  if (!id || typeof document === "undefined") return;
  document.getElementById(id)?.focus();
}
