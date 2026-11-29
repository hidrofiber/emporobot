import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { routing } from "./routing";

function keys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [prefix];
  return Object.entries(value).flatMap(([key, nested]) =>
    keys(nested, prefix ? `${prefix}.${key}` : key),
  );
}

test("static routes are German and English, always prefixed, German by default", () => {
  expect(routing.locales).toEqual(["de", "en"]);
  expect(routing.defaultLocale).toBe("de");
  expect(routing.localePrefix).toBe("always");
  expect(routing.localeDetection).toBe(false);
});

test("category order is humanoids, industrial, service, home, drones", () => {
  expect(CATEGORY_ORDER).toEqual(["humanoid", "industrial", "service", "home", "drone"]);
});

test("German and English message catalogs have the same keys", () => {
  expect(keys(de).sort()).toEqual(keys(en).sort());
  for (const id of CATEGORY_ORDER) {
    expect(de.categories.items).toHaveProperty(id);
    expect(en.categories.items).toHaveProperty(id);
  }
});
