import { expect, test } from "vitest";
import { emailProblem, newPasswordProblem, PASSWORD_MIN_LENGTH, registrationOutcome } from "./form";

test("email problems stay generic and do not invent a domain rule", () => {
  expect(emailProblem("  ")).toBe("missing");
  expect(emailProblem("ada")).toBe("invalid");
  expect(emailProblem("ada@example.com")).toBeNull();
});

test("an existing address with empty identities stays on the neutral inbox", () => {
  expect(registrationOutcome(null, [])).toBe("inbox");
  expect(registrationOutcome({ message: "User already registered" }, [])).toBe("inbox");
  expect(registrationOutcome({ message: "Signups not allowed for this instance" }, [])).toBe("failed");
  expect(registrationOutcome(null, [{ id: "user-1" }])).toBe("inbox");
});

test("a new password needs 10 characters and a matching repeat, not a character class", () => {
  expect(PASSWORD_MIN_LENGTH).toBe(10);
  expect(newPasswordProblem("short", "short")).toBe("short");
  expect(newPasswordProblem("123456789", "123456789")).toBe("short");
  expect(newPasswordProblem("0123456789", "0123456788")).toBe("mismatch");
  expect(newPasswordProblem("onlylower1", "onlylower1")).toBeNull();
});
