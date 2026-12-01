import { expect, test } from "vitest";
import { emailProblem, newPasswordProblem, PASSWORD_MIN_LENGTH } from "./form";

test("email problems stay generic and do not invent a domain rule", () => {
  expect(emailProblem("  ")).toBe("missing");
  expect(emailProblem("ada")).toBe("invalid");
  expect(emailProblem("ada@example.com")).toBeNull();
});

test("a new password needs 10 characters and a matching repeat, not a character class", () => {
  expect(PASSWORD_MIN_LENGTH).toBe(10);
  expect(newPasswordProblem("short", "short")).toBe("short");
  expect(newPasswordProblem("123456789", "123456789")).toBe("short");
  expect(newPasswordProblem("0123456789", "0123456788")).toBe("mismatch");
  expect(newPasswordProblem("onlylower1", "onlylower1")).toBeNull();
});
