import { spawn, type ChildProcess } from "node:child_process";
import { closeSync, createReadStream, existsSync, openSync, readFileSync, readSync, realpathSync, statSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { createServer as createNetServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

const CANDIDATES = [
  "/usr/bin/google-chrome-stable",
  "/usr/bin/google-chrome",
  "/opt/google/chrome/chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/local/bin/google-chrome",
];

const TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".map": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

type Version = { webSocketDebuggerUrl: string };

export type LaunchResult = { ok: true; session: HeadlessSession } | { ok: false; reason: string };

/**
 * Chrome auf ubuntu-latest (pages.yml, Run 46541340159) hat den CDP-Port nicht
 * aufgemacht: der Test hat `httpPort + 1` geraten, stderr verworfen und nach
 * fünf Sekunden aufgegeben. Es fehlte `--disable-dev-shm-usage`, und ein
 * Wrapper kann `--remote-debugging-port` fest verdrahten.
 * Diese Funktion reserviert einen eigenen Port, liest DevToolsActivePort und
 * versucht es einmal erneut. Geht der Port nicht auf, ist kein startbarer
 * Browser da und der Aufrufer überspringt nur den Hydrationsteil.
 */
export async function launchHeadlessChrome(label: string): Promise<LaunchResult> {
  const binaries = chromeCandidates();
  if (binaries.length === 0) return { ok: false, reason: "no Chrome or Chromium binary found" };
  let reason = "chrome did not open a debugging port";
  for (const binary of binaries) {
    const started = await tryLaunch(binary, label);
    if (started.ok) return started;
    reason = started.reason;
    if (!started.reason.includes("exited before")) break;
  }
  return { ok: false, reason: reason.slice(0, 500) };
}

export function serveStatic(rootDir: string): Promise<{ port: number; close: () => Promise<void> }> {
  const root = path.resolve(rootDir);
  const server = createServer((request, response) => {
    const file = resolveStatic(root, request.url ?? "/");
    if (!file) {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
      response.end("not found");
      return;
    }
    const type = TYPES[path.extname(file)] ?? "application/octet-stream";
    response.writeHead(200, { "content-type": type, "cache-control": "no-store" });
    createReadStream(file).pipe(response);
  });
  return listen(server);
}

export class HeadlessSession {
  readonly blocked: string[] = [];
  readonly exceptions: string[] = [];
  private closed = false;

  constructor(
    private browser: ChildProcess,
    private browserSocket: WebSocket,
    private pageSocket: WebSocket,
    private cdp: Cdp,
    private dataDir: string,
    private onExit: () => void,
  ) {
    cdp.onEvent = (method, params) => {
      if (method === "Fetch.requestPaused") {
        const requestId = params.requestId;
        const url = params.request?.url ?? "";
        if (!requestId) return;
        this.blocked.push(url);
        void this.cdp
          .send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" })
          .catch(() => undefined);
        return;
      }
      if (method === "Runtime.exceptionThrown") {
        const details = params.exceptionDetails;
        this.exceptions.push(details?.exception?.description || details?.text || "exception");
      }
    };
  }

  async install(source: string): Promise<void> {
    await this.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source });
  }

  async setViewport(width: number, height: number): Promise<void> {
    await this.cdp.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 800,
    });
  }

  async pressTab(): Promise<void> {
    const key = { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...key });
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
  }

  async goto(url: string): Promise<void> {
    const navigated = (await this.cdp.send("Page.navigate", { url })) as { errorText?: string };
    if (navigated.errorText) throw new Error(navigated.errorText);
    await waitReady(this.cdp);
  }

  async evaluate<T>(expression: string): Promise<T> {
    const result = (await this.cdp.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })) as {
      result?: { value?: T };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    };
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || "evaluate failed");
    }
    return result.result?.value as T;
  }

  resetPageLog(): void {
    this.blocked.length = 0;
    this.exceptions.length = 0;
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    process.off("exit", this.onExit);
    this.browserSocket.close();
    this.pageSocket.close();
    if (this.browser.pid) {
      try {
        process.kill(-this.browser.pid, "SIGKILL");
      } catch {
        this.browser.kill("SIGKILL");
      }
    }
    await rm(this.dataDir, { recursive: true, force: true });
  }
}

function chromeCandidates(): string[] {
  const seen = new Set<string>();
  const found: string[] = [];
  for (const file of CANDIDATES) {
    if (!existsSync(file)) continue;
    let key = file;
    try {
      key = realpathSync(file);
    } catch {
      // Der Pfad bleibt der Schlüssel, auch wenn realpath scheitert.
    }
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(file);
  }
  return found.sort((left, right) => Number(pinsDebuggingPort(left)) - Number(pinsDebuggingPort(right)));
}

function pinsDebuggingPort(file: string): boolean {
  let fd: number | undefined;
  try {
    const size = statSync(file).size;
    fd = openSync(file, "r");
    const buf = Buffer.alloc(Math.min(size, 2048));
    readSync(fd, buf, 0, buf.length, 0);
    if (buf[0] === 0x7f && buf[1] === 0x45) return false;
    const text = buf.toString("utf8");
    if (!text.startsWith("#!")) return false;
    return /--remote-debugging-port=\d+/.test(text) || text.includes("/snap/") || /\bsnap\s+run\b/.test(text);
  } catch {
    return true;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

async function tryLaunch(binary: string, label: string): Promise<LaunchResult> {
  let reason = `${binary}: chrome did not open a debugging port`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const port = await freePort();
    const dataDir = await mkdtemp(path.join(tmpdir(), `emporobot-chrome-${label}-`));
    let exited = false;
    let stderr = "";
    const browser = spawn(
      binary,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--disable-extensions",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-background-networking",
        "--remote-debugging-address=127.0.0.1",
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${dataDir}`,
        "about:blank",
      ],
      { detached: true, stdio: ["ignore", "ignore", "pipe"] },
    );
    const stop = () => {
      if (!browser.pid) return;
      try {
        process.kill(-browser.pid, "SIGKILL");
      } catch {
        browser.kill("SIGKILL");
      }
    };
    process.on("exit", stop);
    browser.once("exit", () => {
      exited = true;
    });
    browser.stderr?.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-2000);
    });
    try {
      const version = await waitForChrome(dataDir, port, () => exited, () => stderr);
      const browserWs = new WebSocket(version.webSocketDebuggerUrl);
      await opened(browserWs);
      const browserCdp = new Cdp(browserWs);
      const created = (await browserCdp.send("Target.createTarget", { url: "about:blank" })) as { targetId: string };
      const pageUrl = await pageSocketUrl(version.webSocketDebuggerUrl, created.targetId);
      const pageWs = new WebSocket(pageUrl);
      await opened(pageWs);
      const page = new Cdp(pageWs);
      await page.send("Page.enable");
      await page.send("Runtime.enable");
      await page.send("Fetch.enable", {
        patterns: [{ urlPattern: "*supabase.co*", requestStage: "Request" }],
      });
      return {
        ok: true,
        session: new HeadlessSession(browser, browserWs, pageWs, page, dataDir, stop),
      };
    } catch (error) {
      reason = `${binary}: ${error instanceof Error ? error.message : String(error)}`;
      process.off("exit", stop);
      stop();
      await rm(dataDir, { recursive: true, force: true }).catch(() => undefined);
      await delay(250);
    }
  }
  return { ok: false, reason };
}

function resolveStatic(root: string, requestUrl: string): string | null {
  let pathname = "/";
  try {
    pathname = decodeURIComponent(new URL(requestUrl, "http://127.0.0.1").pathname);
  } catch {
    return null;
  }
  const relative = pathname.replace(/^\/+/, "");
  let file = path.resolve(root, relative);
  if (file !== root && !file.startsWith(`${root}${path.sep}`)) return null;
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  if (file !== root && !file.startsWith(`${root}${path.sep}`)) return null;
  return file;
}

function listen(server: Server) {
  return new Promise<{ port: number; close: () => Promise<void> }>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolve({
        port,
        close: () =>
          new Promise((done) => {
            server.close(() => done());
          }),
      });
    });
  });
}

async function pageSocketUrl(browserWs: string, targetId: string): Promise<string> {
  const base = browserWs.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const list = (await (await fetch(`${base}/json/list`)).json()) as { id: string; webSocketDebuggerUrl: string }[];
    const page = list.find((item) => item.id === targetId);
    if (page) return page.webSocketDebuggerUrl;
    await delay(50);
  }
  throw new Error("chrome target missing from /json/list");
}

async function waitForChrome(dataDir: string, fallbackPort: number, exited: () => boolean, stderr: () => string) {
  let last = "debugging port not open";
  for (let attempt = 0; attempt < 75; attempt += 1) {
    if (exited()) throw new Error(`exited before the debugging port opened\n${stderr() || last}`);
    const ports = new Set<number>([fallbackPort]);
    const active = path.join(dataDir, "DevToolsActivePort");
    if (existsSync(active)) {
      const line = readFileSync(active, "utf8").split("\n")[0]?.trim();
      const parsed = Number(line);
      if (parsed > 0) ports.add(parsed);
    }
    const logged = stderr().match(/ws:\/\/127\.0\.0\.1:(\d+)\//);
    if (logged?.[1]) ports.add(Number(logged[1]));
    for (const port of ports) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/json/version`);
        if (response.ok) return (await response.json()) as Version;
        last = `http://127.0.0.1:${port}/json/version (${response.status})`;
      } catch (error) {
        last = error instanceof Error ? error.message : last;
      }
    }
    await delay(200);
  }
  throw new Error(`${last}\n${stderr()}`);
}

async function waitReady(page: Cdp) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const result = (await page.send("Runtime.evaluate", {
      expression: "document.readyState",
      returnByValue: true,
    })) as { result?: { value?: string } };
    if (result.result?.value === "complete") return;
    await delay(50);
  }
  throw new Error("page did not load");
}

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createNetServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function opened(socket: WebSocket) {
  return new Promise<void>((resolve, reject) => {
    socket.addEventListener("open", () => resolve());
    socket.addEventListener("error", () => reject(new Error("chrome websocket failed")));
  });
}

type CdpParams = {
  requestId?: string;
  request?: { url?: string };
  exceptionDetails?: { text?: string; exception?: { description?: string } };
};

class Cdp {
  onEvent: (method: string, params: CdpParams) => void = () => undefined;
  private id = 0;
  private pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();

  constructor(private socket: WebSocket) {
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as {
        id?: number;
        method?: string;
        params?: CdpParams;
        result?: unknown;
        error?: { message?: string };
      };
      if (!message.id) {
        if (message.method) this.onEvent(message.method, message.params ?? {});
        return;
      }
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
