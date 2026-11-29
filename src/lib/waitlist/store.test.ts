import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import { createFileStore, createMemoryStore, type WaitlistEntry } from "./store";

const entry: WaitlistEntry = {
  email: "ada@emporobot.com",
  role: "beides",
  locale: "de",
  createdAt: "2026-11-29T00:00:00.000Z",
};

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

test("memory store deduplicates by email", async () => {
  const store = createMemoryStore();
  expect(await store.add(entry)).toBe("created");
  expect(await store.add({ ...entry, email: "ADA@emporobot.com", role: "kaeufer" })).toBe("duplicate");
});

test("file store persists across instances and deduplicates", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "emporobot-waitlist-"));
  directories.push(directory);
  const file = path.join(directory, "nested", "waitlist.json");

  expect(await createFileStore(file).add(entry)).toBe("created");
  expect(await createFileStore(file).add(entry)).toBe("duplicate");
});
