import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyListingRedirects, listingRedirectRules, PUBLISHED_LISTING_CACHE } from "../src/lib/listing-redirects.ts";
import { assertIonosSupabaseEnv } from "../src/lib/supabase-public-key.ts";

const root = process.cwd();
const env: NodeJS.ProcessEnv = {
  ...process.env,
  NEXT_PUBLIC_BASE_PATH: "",
  NEXT_PUBLIC_ASSET_PREFIX: "",
  NEXT_PUBLIC_SITE_URL: "https://emporobot.com",
};

function run(command: string, args: string[], extra?: Record<string, string>) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...env, ...extra },
    stdio: "inherit",
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
try {
  if (supabaseUrl && supabaseKey) assertIonosSupabaseEnv(supabaseUrl, supabaseKey);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Der Supabase-Schlüssel ist nicht zulässig. Der Build wird abgebrochen.");
  process.exit(1);
}

run("npm", ["run", "build"]);
const htaccess = readFileSync(path.join(root, "deploy", "ionos", ".htaccess"), "utf8");
writeFileSync(path.join(root, "out", ".htaccess"), applyListingRedirects(htaccess, listingRedirectRules(readListingRedirects())));

function readListingRedirects() {
  const file = path.join(root, PUBLISHED_LISTING_CACHE);
  if (!existsSync(file)) return [];
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((row) => {
      if (!row || typeof row !== "object") return [];
      const id = "id" in row && typeof row.id === "string" ? row.id : "";
      const slug = "slug" in row && typeof row.slug === "string" ? row.slug : "";
      return id && slug ? [{ id, slug }] : [];
    });
  } catch {
    console.warn("[emporobot] Die Redirect-Liste konnte nicht gelesen werden. UUID-Adressen bleiben ohne 301.");
    return [];
  }
}

if (process.env.REQUIRE_LEGAL_EXPORT !== "0") {
  run("npx", ["vitest", "run", "src/lib/legal/export-editorial.test.ts"], { REQUIRE_LEGAL_EXPORT: "1" });
}

if (process.env.CHECK_LEGAL_PLACEHOLDERS !== "0") {
  run(process.execPath, ["--experimental-strip-types", "scripts/check-legal-placeholders.ts"]);
}
