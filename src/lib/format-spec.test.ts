import { expect, test } from "vitest";
import { formatSpec, type Spec } from "./sample-catalog";

const height: Spec = { kind: "measure", key: "height", amount: 1.7999999999999998, unit: "m", digits: 1 };
const hours: Spec = { kind: "measure", key: "hours", amount: 2700, unit: "h" };

test("formatSpec rounds height and groups hours for German and English", () => {
  expect(formatSpec(height, "de")).toBe("1,8 m");
  expect(formatSpec(hours, "de")).toBe("2.700 h");
  expect(formatSpec({ kind: "measure", key: "height", amount: 1.8, unit: "m", digits: 1 }, "en")).toBe("1.8 m");
  expect(formatSpec(hours, "en")).toBe("2,700 h");
});
