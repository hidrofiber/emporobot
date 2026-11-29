import { expect, test } from "vitest";
import { createRateLimiter } from "./rate-limit";

test("allows a burst and then blocks inside the window", () => {
  const limiter = createRateLimiter({ limit: 2, windowMs: 1_000 });
  expect(limiter.allow("local", 0)).toBe(true);
  expect(limiter.allow("local", 10)).toBe(true);
  expect(limiter.allow("local", 20)).toBe(false);
  expect(limiter.allow("local", 1_100)).toBe(true);
});
