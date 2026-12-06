/** @vitest-environment jsdom */
import { expect, test } from "vitest";
import { focusInvalidAccountField } from "./focus-field";

test("a failed account save focuses the first invalid field", () => {
  document.body.innerHTML = [
    "display-name",
    "country",
    "company",
    "legal-form",
    "street",
    "postal",
    "city",
    "trader-email",
    "phone",
    "lawful-goods",
  ]
    .map((id) => `<input id="${id}" />`)
    .join("");

  focusInvalidAccountField(true, { legalForm: "missing", email: "missing" });
  expect(document.activeElement?.id).toBe("display-name");

  focusInvalidAccountField(false, { street: "missing", email: "invalid", lawfulGoods: "missing" });
  expect(document.activeElement?.id).toBe("street");

  focusInvalidAccountField(false, { lawfulGoods: "missing" });
  expect(document.activeElement?.id).toBe("lawful-goods");

  (document.getElementById("street") as HTMLInputElement).focus();
  focusInvalidAccountField(false, {});
  expect(document.activeElement?.id).toBe("street");
});
