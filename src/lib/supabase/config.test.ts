import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import { isSupabaseConfigured, supabasePublicConfig } from "./config";

const URL_KEY = "NEXT_PUBLIC_SUPABASE_URL";
const ANON_KEY = "NEXT_PUBLIC_SUPABASE_ANON_KEY";

afterEach(() => {
  delete process.env[URL_KEY];
  delete process.env[ANON_KEY];
});

test("login and the waitlist stay off when either public value is missing", () => {
  delete process.env[URL_KEY];
  delete process.env[ANON_KEY];
  expect(supabasePublicConfig()).toBeNull();
  expect(isSupabaseConfigured()).toBe(false);

  process.env[URL_KEY] = "https://example.supabase.co";
  expect(isSupabaseConfigured()).toBe(false);

  process.env[URL_KEY] = "  ";
  process.env[ANON_KEY] = "  ";
  expect(isSupabaseConfigured()).toBe(false);
});

test("both public values enable the client configuration", () => {
  process.env[URL_KEY] = " https://example.supabase.co ";
  process.env[ANON_KEY] = " sb_publishable_example ";
  expect(supabasePublicConfig()).toEqual({
    url: "https://example.supabase.co",
    anonKey: "sb_publishable_example",
  });
});

async function sourceFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.name === "node_modules" || entry.name === "out" || entry.name === ".next" || entry.name === ".git" || entry.name === "coverage") {
        return [];
      }
      if (entry.isDirectory()) return sourceFiles(full);
      if (/\.(ts|tsx|js|jsx|json|sql|toml|example|yml|md)$/.test(entry.name) || entry.name === ".env.example") {
        return [full];
      }
      return [];
    }),
  );
  return nested.flat();
}

test("the repo holds no supabase secret and the example key is only a placeholder", async () => {
  const root = process.cwd();
  const example = await readFile(path.join(root, ".env.example"), "utf8");
  expect(example).toContain("NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co");
  expect(example).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_REPLACE_ME");
  expect(example).not.toMatch(/sb_secret_/);
  expect(example).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}/);

  const files = await sourceFiles(root);
  const secret = /sb_secret_[A-Za-z0-9._-]+/;
  const hits: string[] = [];
  for (const file of files) {
    if (file.endsWith(`${path.sep}src${path.sep}lib${path.sep}supabase${path.sep}config.test.ts`)) continue;
    const text = await readFile(file, "utf8");
    if (secret.test(text)) hits.push(path.relative(root, file));
  }
  expect(hits).toEqual([]);
});
