import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

export function repoPath(...parts: string[]) {
  return path.join(repoRoot, ...parts);
}

export async function createMigratedDb() {
  const db = new PGlite();
  await db.exec(await readFile(repoPath("db/pglite-shim.sql"), "utf8"));
  await db.exec(await readFile(repoPath("db/pglite-migrator.sql"), "utf8"));

  const dir = repoPath("supabase/migrations");
  const files = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort();

  await db.exec("set role emporobot_migrator");
  try {
    for (const name of files) {
      const sqlText = await readFile(path.join(dir, name), "utf8");
      try {
        await db.exec(sqlText);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Migration ${name} failed: ${message}`, { cause: error });
      }
    }
  } finally {
    await db.exec("reset role");
  }

  return db;
}
