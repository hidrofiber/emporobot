import { expect, test, vi } from "vitest";
import { submitWaitlistEntry } from "./submit";

const row = { email: "ada@example.com", locale: "de" };

test("a successful insert is created and does not read the row back", async () => {
  const insert = vi.fn(async () => ({ error: null }));
  await expect(submitWaitlistEntry(insert, row)).resolves.toBe("created");
  expect(insert).toHaveBeenCalledWith(row);
});

test("a duplicate email is reported without a select", async () => {
  const insert = vi.fn(async () => ({ error: { code: "23505" } }));
  await expect(submitWaitlistEntry(insert, row)).resolves.toBe("duplicate");
});

test("other errors and thrown clients stay unavailable", async () => {
  await expect(submitWaitlistEntry(async () => ({ error: { code: "42501" } }), row)).resolves.toBe(
    "unavailable",
  );
  await expect(
    submitWaitlistEntry(async () => {
      throw new Error("network");
    }, row),
  ).resolves.toBe("unavailable");
});
