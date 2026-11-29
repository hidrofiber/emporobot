import { expect, test } from "vitest";
import { conditionMeterOn } from "./condition-meter";

test("Neu fills five dots and Für Teile fills one", () => {
  const dots = (rank: number) => [1, 2, 3, 4, 5].filter((step) => conditionMeterOn(rank, step));
  expect(dots(1)).toEqual([1, 2, 3, 4, 5]);
  expect(dots(2)).toEqual([1, 2, 3, 4]);
  expect(dots(3)).toEqual([1, 2, 3]);
  expect(dots(4)).toEqual([1, 2]);
  expect(dots(5)).toEqual([1]);
});
