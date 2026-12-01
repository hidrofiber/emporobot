import { expect, test } from "vitest";
import { accountInitials, accountLabel } from "./initials";

test("initials prefer a name and otherwise use the mailbox", () => {
  expect(accountInitials("Ada Lovelace", "ada@example.com")).toBe("AL");
  expect(accountInitials(null, "studio@example.com")).toBe("ST");
  expect(accountInitials("  ", "a@example.com")).toBe("A");
  expect(accountLabel("Ada Lovelace", "ada@example.com")).toBe("Ada Lovelace");
  expect(accountLabel(null, "ada@example.com")).toBe("ada@example.com");
});
