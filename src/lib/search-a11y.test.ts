import { expect, test } from "vitest";
import { cardImageLabel, categoryPressed } from "./search-a11y";

test("category filters report which one is pressed", () => {
  expect(categoryPressed("all", "all")).toBe(true);
  expect(categoryPressed("all", "industrial")).toBe(false);
  expect(categoryPressed("drone", "drone")).toBe(true);
});

test("card image names keep the visible sample label", () => {
  expect(cardImageLabel("Nebelwerk Gelenkarm", "Beispielbild")).toBe("Nebelwerk Gelenkarm, Beispielbild");
  expect(cardImageLabel("Nebelwerk Gelenkarm", "Sample image")).toBe("Nebelwerk Gelenkarm, Sample image");
  expect(cardImageLabel("Nebelwerk Gelenkarm", "Beispielbild", "Highlight")).toBe(
    "Nebelwerk Gelenkarm, Beispielbild, Highlight",
  );
  expect(cardImageLabel("Nebelwerk Gelenkarm", "Beispielbild", null)).toBe("Nebelwerk Gelenkarm, Beispielbild");
});
