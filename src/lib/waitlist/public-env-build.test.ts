import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();
const onDir = ".next-export-waitlist-on";
const offDir = ".next-export-waitlist-off";
const supabaseUrl = "https://example.supabase.co";
const chrome = ["/usr/local/bin/google-chrome", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"].find((file) =>
  existsSync(file),
);

test(
  "the built client keeps the waitlist flag after hydration and stays closed without it",
  async () => {
    await rm(path.join(root, ".next"), { recursive: true, force: true });
    await rm(path.join(root, onDir), { recursive: true, force: true });
    await build(onDir, {
      NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "1",
      NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_example",
    });
    const onChunks = await readChunks(onDir);
    const signupChunk = onChunks.find((chunk) => chunk.includes("waitlist-signup"));
    expect(signupChunk, "client chunk with waitlist-signup").toBeTruthy();
    expect(signupChunk).toContain(supabaseUrl);

    await rm(path.join(root, ".next"), { recursive: true, force: true });
    await rm(path.join(root, offDir), { recursive: true, force: true });
    await build(offDir, {
      NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
    });
    const offChunks = await readChunks(offDir);
    expect(offChunks.join("\n")).not.toContain(supabaseUrl);
    const offHome = await readFile(path.join(root, offDir, "de/index.html"), "utf8");
    expect(offHome).toContain("Die Warteliste ist noch nicht verfügbar. Es werden keine Daten gespeichert.");

    if (!chrome) return;

    await expectHydrated(onDir, {
      homeIncludes: "Bestätigungslink",
      homeExcludes: "Die Warteliste ist noch nicht verfügbar.",
      confirmExcludes: "nicht eingerichtet",
      fieldsetDisabled: false,
    });
    await expectHydrated(offDir, {
      homeIncludes: "Die Warteliste ist noch nicht verfügbar. Es werden keine Daten gespeichert.",
      homeExcludes: "Bestätigungslink",
      confirmExcludes: "Der Link wird geprüft.",
      fieldsetDisabled: true,
    });
  },
  180_000,
);

async function build(exportDir: string, extra: Record<string, string>) {
  const log = await run(path.join(root, "node_modules/.bin/next"), ["build"], {
    ...process.env,
    ...extra,
    NEXT_EXPORT_DIR: exportDir,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_BASE_PATH: "",
    NEXT_PUBLIC_ASSET_PREFIX: "",
  });
  if (log.code !== 0) throw new Error(`next build failed\n${log.output.slice(-4000)}`);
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

async function readChunks(dir: string) {
  const files = await walk(path.join(root, dir, "_next/static/chunks"));
  return Promise.all(files.filter((file) => file.endsWith(".js")).map((file) => readFile(file, "utf8")));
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

async function expectHydrated(
  dir: string,
  expected: { homeIncludes: string; homeExcludes: string; confirmExcludes: string; fieldsetDisabled: boolean },
) {
  const port = await freePort();
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(root, dir)], {
    stdio: "ignore",
  });
  const browser = spawn(
    chrome!,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      `--remote-debugging-port=${port + 1}`,
      `--user-data-dir=/tmp/emporobot-waitlist-doi-${port}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  try {
    const version = await waitJson(`http://127.0.0.1:${port + 1}/json/version`);
    const browserWs = new WebSocket(version.webSocketDebuggerUrl as string);
    await opened(browserWs);
    const browserCdp = new Cdp(browserWs);
    const created = (await browserCdp.send("Target.createTarget", { url: "about:blank" })) as { targetId: string };
    const list = (await (await fetch(`http://127.0.0.1:${port + 1}/json/list`)).json()) as {
      id: string;
      webSocketDebuggerUrl: string;
    }[];
    const pageWs = new WebSocket(list.find((item) => item.id === created.targetId)!.webSocketDebuggerUrl);
    await opened(pageWs);
    const page = new Cdp(pageWs);
    await page.send("Page.enable");

    await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/de/` });
    await waitReady(page);
    await delay(1200);
    const home = await evaluate(page, `(() => {
      const note = document.querySelector("#warteliste [role=status]");
      const fieldset = document.querySelector("#warteliste fieldset");
      return { note: note ? note.textContent.trim() : "", disabled: fieldset ? fieldset.disabled : null };
    })()`);
    expect(home.note).toContain(expected.homeIncludes);
    expect(home.note).not.toContain(expected.homeExcludes);
    expect(home.disabled).toBe(expected.fieldsetDisabled);

    await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/de/waitlist/confirm/` });
    await waitReady(page);
    await delay(1200);
    const confirm = await evaluate(page, `(() => {
      const note = document.querySelector(".form-card [role=status]");
      return { note: note ? note.textContent.trim() : "", disabled: null };
    })()`);
    expect(confirm.note).not.toContain(expected.confirmExcludes);
  } finally {
    browser.kill("SIGKILL");
    server.kill("SIGKILL");
  }
}

async function evaluate(page: Cdp, expression: string) {
  const result = (await page.send("Runtime.evaluate", { expression, returnByValue: true })) as {
    result?: { value?: { note: string; disabled: boolean | null } | string };
  };
  return result.result?.value as { note: string; disabled: boolean | null };
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function waitJson(url: string) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      return await (await fetch(url)).json();
    } catch {
      await delay(100);
    }
  }
  throw new Error(url);
}

async function waitReady(page: Cdp) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const result = (await page.send("Runtime.evaluate", {
      expression: "document.readyState",
      returnByValue: true,
    })) as { result?: { value?: string } };
    if (result.result?.value === "complete") return;
    await delay(50);
  }
  throw new Error("page did not load");
}

function opened(socket: WebSocket) {
  return new Promise<void>((resolve) => socket.addEventListener("open", () => resolve()));
}

class Cdp {
  private id = 0;
  private pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();

  constructor(private socket: WebSocket) {
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: { message?: string } };
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message ?? "cdp"));
      else pending.resolve(message.result);
    });
  }

  send(method: string, params: object = {}) {
    const id = ++this.id;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
}
