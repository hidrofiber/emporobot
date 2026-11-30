import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();
const chrome = ["/usr/local/bin/google-chrome", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"].find((file) =>
  existsSync(file),
);
const pageFile = path.join(root, "out/de/kontakt/index.html");
const ionosPage = existsSync(pageFile) && !readFileSync(pageFile, "utf8").includes("/emporobot/_next");
const axeSource = readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8");

const PAGES = ["/de/kontakt/", "/en/kontakt/"] as const;

test.skipIf(!chrome || !ionosPage)(
  "the contact page has no overflow at 375px and no axe violations",
  async () => {
    const port = 4371;
    const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(root, "out")], {
      stdio: "ignore",
    });
    const browser = spawn(
      chrome!,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--remote-debugging-port=9337",
        `--user-data-dir=/tmp/emporobot-contact-a11y-${process.pid}`,
        "about:blank",
      ],
      { stdio: "ignore" },
    );
    try {
      await waitForHttp(`http://127.0.0.1:${port}/de/kontakt/`);
      const version = await waitForJson("http://127.0.0.1:9337/json/version");
      const browserWs = new WebSocket(version.webSocketDebuggerUrl as string);
      await opened(browserWs);
      const browserCdp = new Cdp(browserWs);
      const created = (await browserCdp.send("Target.createTarget", { url: "about:blank" })) as { targetId: string };
      const list = (await (await fetch("http://127.0.0.1:9337/json/list")).json()) as {
        id: string;
        webSocketDebuggerUrl: string;
      }[];
      const pageWs = new WebSocket(list.find((item) => item.id === created.targetId)!.webSocketDebuggerUrl);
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
          await page.send("Runtime.evaluate", {
            expression: `document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`,
          });
          const measured = await evaluate<{ overflow: boolean; footer: boolean; width: number }>(page, `(() => {
            const html = document.documentElement;
            const footer = document.querySelector("footer a[href*='kontakt']");
            return {
              overflow: html.scrollWidth > html.clientWidth + 1,
              footer: Boolean(footer),
              width: html.clientWidth
            };
          })()`);
          expect(measured.overflow, `${route} ${theme} ${measured.width}`).toBe(false);
          expect(measured.footer, `${route} ${theme}`).toBe(true);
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

      await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/de/kontakt/` });
      await waitReady(page);
      const mailto = await evaluate<string>(page, `new Promise((resolve) => {
        const started = performance.now();
        const tick = () => {
          if (document.documentElement.dataset.contactReady !== "true") {
            if (performance.now() - started > 8000) resolve("not-hydrated");
            else setTimeout(tick, 50);
            return;
          }
          const form = document.querySelector("main form");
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
      expect(decodeURIComponent(href)).toContain("Ada Beispiel");
      expect(decodeURIComponent(href)).toContain("Hallo");
    } finally {
      browser.kill("SIGKILL");
      server.kill("SIGKILL");
    }
  },
  90_000,
);

async function waitForHttp(url: string) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // server still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(url);
}

async function waitForJson(url: string) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      return await (await fetch(url)).json();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(url);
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
