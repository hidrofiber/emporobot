import { spawnSync } from "node:child_process";
import { copyFileSync } from "node:fs";
import path from "node:path";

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

run("npm", ["run", "build"]);
copyFileSync(path.join(root, "deploy", "ionos", ".htaccess"), path.join(root, "out", ".htaccess"));

if (process.env.REQUIRE_LEGAL_EXPORT !== "0") {
  run("npx", ["vitest", "run", "src/lib/legal/export-editorial.test.ts"], { REQUIRE_LEGAL_EXPORT: "1" });
}

if (process.env.CHECK_LEGAL_PLACEHOLDERS !== "0") {
  run(process.execPath, ["--experimental-strip-types", "scripts/check-legal-placeholders.ts"]);
}
