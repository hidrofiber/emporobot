import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const root = process.cwd();
const lockDir = path.join(tmpdir(), "emporobot-next-export-build.lock");

export type ClientChunk = { file: string; text: string };

/** Statischer Export in ein eigenes distDir. Zwei Testdateien teilen sich das Lock. */
export async function buildStaticExport(exportDir: string, extra: Record<string, string>): Promise<void> {
  const release = await acquireBuildLock();
  try {
    const log = await run(path.join(root, "node_modules/.bin/next"), ["build"], {
      ...process.env,
      ...extra,
      NEXT_EXPORT_DIR: exportDir,
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_BASE_PATH: "",
      NEXT_PUBLIC_ASSET_PREFIX: "",
    });
    if (log.code !== 0) throw new Error(`next build failed\n${log.output.slice(-4000)}`);
  } finally {
    await release();
  }
}

export async function readClientChunks(exportDir: string): Promise<ClientChunk[]> {
  const files = await walk(path.join(root, exportDir, "_next/static/chunks"));
  const scripts = files.filter((file) => file.endsWith(".js"));
  return Promise.all(scripts.map(async (file) => ({ file, text: await readFile(file, "utf8") })));
}

function run(command: string, args: string[], env: NodeJS.ProcessEnv) {
  return new Promise<{ code: number | null; output: string }>((resolve) => {
    const child = spawn(command, args, { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.on("exit", (code) => resolve({ code, output }));
  });
}

async function walk(dir: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      return [full];
    }),
  );
  return nested.flat();
}

async function acquireBuildLock(): Promise<() => Promise<void>> {
  const deadline = Date.now() + 180_000;
  for (;;) {
    try {
      await mkdir(lockDir);
      await writeFile(path.join(lockDir, "pid"), String(process.pid));
      return async () => {
        const current = await readFile(path.join(lockDir, "pid"), "utf8").catch(() => "");
        if (current.trim() === String(process.pid)) await rm(lockDir, { recursive: true, force: true });
      };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;
      if (await lockIsStale()) {
        await rm(lockDir, { recursive: true, force: true });
        continue;
      }
      if (Date.now() > deadline) throw new Error("timed out waiting for the next build lock");
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
}

async function lockIsStale(): Promise<boolean> {
  const pid = Number(await readFile(path.join(lockDir, "pid"), "utf8").catch(() => ""));
  if (!Number.isInteger(pid) || pid <= 0) {
    const info = await stat(lockDir).catch(() => null);
    return info != null && Date.now() - info.mtimeMs > 30_000;
  }
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "EPERM";
  }
}
