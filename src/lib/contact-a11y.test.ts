import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();
const chrome = ["/usr/local/bin/google-chrome", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"].find((file) =>
  existsSync(file),
);
const pageFile = path.join(root, "out/de/kontakt/index.html");
const ionosPage = existsSync(pageFile) && !readFileSync(pageFile, "utf8").includes("/emporobot/_next");
const axeSource = readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8");

const PAGES = ["/de/kontakt/", "/en/kontakt/", "/de/kontakt/?betreff=dsa", "/en/kontakt/?betreff=dsa"] as const;

test.skipIf(!chrome || !ionosPage)(
  "the contact page has no overflow at 375px and no axe violations",
  async () => {
    const port = await freePort();
    const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(root, "out")], {
      stdio: "ignore",
    });
    let browser: ChildProcess | undefined;
    let browserWs: WebSocket | undefined;
    let pageWs: WebSocket | undefined;
    try {
      await waitForHttp(`http://127.0.0.1:${port}/de/kontakt/`);
      const started = await startChrome(chrome!);
      browser = started.browser;
      const version = started.version;
      browserWs = new WebSocket(version.webSocketDebuggerUrl);
      await opened(browserWs);
      const browserCdp = new Cdp(browserWs);
      const created = (await browserCdp.send("Target.createTarget", { url: "about:blank" })) as { targetId: string };
      const browserHttp = version.webSocketDebuggerUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
      const list = (await (await fetch(`${browserHttp}/json/list`)).json()) as {
        id: string;
        webSocketDebuggerUrl: string;
      }[];
      pageWs = new WebSocket(list.find((item) => item.id === created.targetId)!.webSocketDebuggerUrl);
      await opened(pageWs);
      const page = new Cdp(pageWs);
      await page.send("Page.enable");
      await page.send("Runtime.enable");
      await page.send("Emulation.setDeviceMetricsOverride", {
        width: 375,
        height: 812,
        deviceScaleFactor: 1,
        mobile: true,
      });

      for (const route of PAGES) {
        for (const theme of ["light", "dark"] as const) {
          await page.send("Page.navigate", { url: `http://127.0.0.1:${port}${route}` });
          await waitReady(page);
          await evaluate(page, `new Promise((resolve) => {
            const tick = () => {
              const ready = document.documentElement.dataset.contactReady === "true";
              const select = document.querySelector("main form:not([hidden]) select[name=subject]");
              const wantDsa = location.search.includes("betreff=dsa");
              if (ready && select && (!wantDsa || select.value === "dsa")) resolve(true);
              else setTimeout(tick, 50);
            };
            tick();
          })`);
          await page.send("Runtime.evaluate", {
            expression: `document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`,
          });
          const measured = await evaluate<{
            overflow: boolean;
            footer: boolean;
            width: number;
            underline: boolean;
            distinct: boolean;
            wrap: string;
          }>(page, `(() => {
            const html = document.documentElement;
            const footer = document.querySelector("footer a[href*='kontakt']");
            const link = document.querySelector("main a[href^='mailto:']");
            const linkStyle = link ? getComputedStyle(link) : null;
            const parentStyle = link?.parentElement ? getComputedStyle(link.parentElement) : null;
            return {
              overflow: html.scrollWidth > html.clientWidth + 1,
              footer: Boolean(footer),
              width: html.clientWidth,
              underline: Boolean(linkStyle && (linkStyle.textDecorationLine || linkStyle.textDecoration).includes("underline")),
              distinct: Boolean(linkStyle && parentStyle && linkStyle.color !== parentStyle.color),
              wrap: linkStyle ? linkStyle.overflowWrap : ""
            };
          })()`);
          expect(measured.overflow, `${route} ${theme} ${measured.width}`).toBe(false);
          expect(measured.footer, `${route} ${theme}`).toBe(true);
          expect(measured.underline, `${route} ${theme}`).toBe(true);
          expect(measured.distinct, `${route} ${theme}`).toBe(true);
          expect(measured.wrap, `${route} ${theme}`).toBe("anywhere");
          await page.send("Runtime.evaluate", { expression: axeSource });
          const violations = await evaluate<unknown[]>(page, `axe.run(document, { resultTypes: ["violations"] }).then((result) => result.violations.map((item) => ({
            id: item.id,
            impact: item.impact,
            help: item.help,
            target: item.nodes.slice(0, 3).map((node) => node.target.join(" "))
          })))`);
          expect(violations, `${route} ${theme}`).toEqual([]);
        }
      }

      await page.send("Emulation.setDeviceMetricsOverride", {
        width: 1280,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/de/kontakt/` });
      await waitReady(page);
      const wide = await evaluate<{ width: number }>(page, `new Promise((resolve) => {
        const tick = () => {
          const form = document.querySelector("main form:not([hidden])");
          if (document.documentElement.dataset.contactReady === "true" && form) {
            resolve({ width: Math.round(form.getBoundingClientRect().width) });
            return;
          }
          setTimeout(tick, 50);
        };
        tick();
      })`);
      expect(wide.width).toBeLessThanOrEqual(42 * 16);
      await page.send("Emulation.setDeviceMetricsOverride", {
        width: 375,
        height: 812,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/de/kontakt/` });
      await waitReady(page);
      const invalid = await evaluate<{ name: string | null; status: boolean }>(page, `new Promise((resolve) => {
        const tick = () => {
          const form = document.querySelector("main form:not([hidden])");
          if (document.documentElement.dataset.contactReady !== "true" || !form) {
            setTimeout(tick, 50);
            return;
          }
          form.requestSubmit();
          const check = () => {
            const field = form.querySelector("[name=name]");
            const status = form.querySelector("[role=status]");
            if (field && field.getAttribute("aria-invalid") === "true" && status) {
              resolve({ name: field.getAttribute("aria-invalid"), status: true });
              return;
            }
            setTimeout(check, 50);
          };
          check();
        };
        tick();
      })`);
      expect(invalid).toEqual({ name: "true", status: true });
      const mailto = await evaluate<string>(page, `new Promise((resolve) => {
        const started = performance.now();
        const tick = () => {
          if (document.documentElement.dataset.contactReady !== "true") {
            if (performance.now() - started > 8000) resolve("not-hydrated");
            else setTimeout(tick, 50);
            return;
          }
          const form = document.querySelector("main form:not([hidden])");
          form.querySelector("[name=name]").value = "Ada Beispiel";
          form.querySelector("[name=email]").value = "ada@example.com";
          form.querySelector("[name=message]").value = "Hallo";
          form.requestSubmit();
          resolve(window.__mailto || "submitted");
        };
        tick();
      })`);
      await new Promise((resolve) => setTimeout(resolve, 400));
      const noticed = page.events
        .map((event) => event.params?.url || "")
        .filter((url) => url.startsWith("mailto:"));
      const href = noticed[0] || String(mailto);
      expect(href, JSON.stringify(page.events.slice(-8))).toMatch(/^mailto:support@emporobot\.com\?/);
      expect(decodeURIComponent(href)).toContain("Kontakt über emporobot.com");
      expect(decodeURIComponent(href)).toContain("Ada Beispiel");
      expect(decodeURIComponent(href)).toContain("Hallo");

      page.events.length = 0;
      await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/de/kontakt/?betreff=dsa` });
      await waitReady(page);
      const dsaForm = await evaluate<{ invalid: string | null; title: string; mailto: boolean }>(page, `new Promise((resolve) => {
        const tick = () => {
          const form = document.querySelector("main form[data-dsa-form]");
          const select = form && form.querySelector("select[name=subject]");
          if (document.documentElement.dataset.contactReady === "true" && form && select && select.value === "dsa") {
            form.requestSubmit();
            const check = () => {
              const field = form.querySelector("[name=content_ref]");
              if (field && field.getAttribute("aria-invalid") === "true") {
                resolve({
                  invalid: field.getAttribute("aria-invalid"),
                  title: form.querySelector("h1") ? form.querySelector("h1").textContent : "",
                  mailto: Boolean(form.querySelector("a[href^='mailto:support@emporobot.com']"))
                });
                return;
              }
              setTimeout(check, 50);
            };
            check();
            return;
          }
          setTimeout(tick, 50);
        };
        tick();
      })`);
      expect(dsaForm).toEqual({
        invalid: "true",
        title: "Rechtswidrige Inhalte melden",
        mailto: true,
      });
      expect(page.events.some((event) => String(event.params?.url || "").startsWith("mailto:"))).toBe(false);
    } finally {
      browserWs?.close();
      pageWs?.close();
      browser?.kill("SIGKILL");
      server.kill("SIGKILL");
    }
  },
  180_000,
);

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function waitForHttp(url: string) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        await response.body?.cancel();
        return;
      }
      await response.body?.cancel();
    } catch {
      // server still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(url);
}

async function waitForChrome(dataDir: string, fallbackPort: number, exited: () => boolean) {
  let last = "debugging port not open";
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (exited()) throw new Error(`chrome exited before the debugging port opened\n${last}`);
    let port = fallbackPort;
    const active = path.join(dataDir, "DevToolsActivePort");
    if (existsSync(active)) {
      const line = readFileSync(active, "utf8").split("\n")[0]?.trim();
      const parsed = Number(line);
      if (parsed > 0) port = parsed;
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return (await response.json()) as { webSocketDebuggerUrl: string };
      last = `http://127.0.0.1:${port}/json/version (${response.status})`;
    } catch (error) {
      last = error instanceof Error ? error.message : last;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(last);
}

async function startChrome(binary: string) {
  let detail = "chrome did not open a debugging port";
  for (let launch = 0; launch < 2; launch += 1) {
    const port = await freePort();
    const dataDir = mkdtempSync(path.join(tmpdir(), "emporobot-contact-a11y-"));
    let exited = false;
    const browser = spawn(
      binary,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--remote-debugging-address=127.0.0.1",
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${dataDir}`,
        "about:blank",
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let stderr = "";
    browser.once("exit", () => {
      exited = true;
    });
    browser.stderr?.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-2000);
    });
    try {
      const version = await waitForChrome(dataDir, port, () => exited);
      return { browser, version };
    } catch (error) {
      detail = `${error instanceof Error ? error.message : error}${stderr ? `\n${stderr}` : ""}`;
      browser.kill("SIGKILL");
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(detail);
}

function opened(socket: WebSocket) {
  return new Promise<void>((resolve) => socket.addEventListener("open", () => resolve()));
}

class Cdp {
  private id = 0;
  private pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  events: { method?: string; params?: { url?: string } }[] = [];

  constructor(private socket: WebSocket) {
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as {
        id?: number;
        result?: unknown;
        error?: unknown;
        method?: string;
        params?: { url?: string };
      };
      if (!message.id) {
        this.events.push(message);
        return;
      }
      if (!this.pending.has(message.id)) return;
      const waiter = this.pending.get(message.id)!;
      this.pending.delete(message.id);
      if (message.error) waiter.reject(new Error(JSON.stringify(message.error)));
      else waiter.resolve(message.result);
    });
  }

  send(method: string, params: object = {}) {
    const id = ++this.id;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
}

async function waitReady(page: Cdp) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const result = (await page.send("Runtime.evaluate", {
      expression: "document.readyState",
      returnByValue: true,
    })) as { result?: { value?: string } };
    if (result.result?.value === "complete") return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("page did not load");
}

async function evaluate<T>(page: Cdp, expression: string) {
  const result = (await page.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  })) as { result?: { value?: T }; exceptionDetails?: { text?: string; exception?: { description?: string } } };
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || "evaluate failed");
  }
  return result.result?.value as T;
}
