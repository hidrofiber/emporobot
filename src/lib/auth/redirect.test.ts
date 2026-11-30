import { expect, test } from "vitest";
import { authCallbackUrl } from "./redirect";

test("the oauth return url uses the current origin and the base path", () => {
  expect(authCallbackUrl("de", { origin: "http://localhost:3000", basePath: "" })).toBe(
    "http://localhost:3000/de/auth/callback/",
  );
  expect(authCallbackUrl("en", { origin: "http://127.0.0.1:3847", basePath: "" })).toBe(
    "http://127.0.0.1:3847/en/auth/callback/",
  );
  expect(
    authCallbackUrl("de", { origin: "https://hidrofiber.github.io", basePath: "/emporobot" }),
  ).toBe("https://hidrofiber.github.io/emporobot/de/auth/callback/");
});
