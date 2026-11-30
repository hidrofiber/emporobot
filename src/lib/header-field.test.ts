import { spawn } from "node:child_process";
import { existsSync, mkdirSync, symlinkSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();
const chrome = ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"].find((file) => existsSync(file));
const built = existsSync(path.join(root, "out/de/suche/index.html"));

test.skipIf(!chrome || !built)(
  "the header field stays at least 180px and shows the placeholder that fits",
  async () => {
    const port = 4193;
    const serve = path.join("/tmp", "emporobot-field-serve");
    mkdirSync(serve, { recursive: true });
    const link = path.join(serve, "emporobot");
    if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    const server = spawn(
      "python3",
      ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", serve],
      { stdio: "ignore" },
    );
    const browser = spawn(
      chrome!,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        `--remote-debugging-port=9244`,
        "--user-data-dir=/tmp/emporobot-header-field-test",
        "about:blank",
      ],
      { stdio: "ignore" },
    );
    try {
      const version = await waitFor(`http://127.0.0.1:9244/json/version`);
      const browserWs = new WebSocket(version.webSocketDebuggerUrl as string);
      await opened(browserWs);
      const cdp = new Cdp(browserWs);
      const created = (await cdp.send("Target.createTarget", { url: "about:blank" })) as { targetId: string };
      const window = (await cdp.send("Browser.getWindowForTarget", { targetId: created.targetId })) as {
        windowId: number;
      };
      const list = (await (await fetch("http://127.0.0.1:9244/json/list")).json()) as {
        id: string;
        webSocketDebuggerUrl: string;
      }[];
      const pageWs = new WebSocket(list.find((item) => item.id === created.targetId)!.webSocketDebuggerUrl);
      await opened(pageWs);
      const page = new Cdp(pageWs);
      await page.send("Page.enable");
      for (const width of [1152, 1200, 1280, 1440]) {
        await cdp.send("Browser.setWindowBounds", {
          windowId: window.windowId,
          bounds: { width, height: 900, windowState: "normal" },
        });
        await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/emporobot/de/suche/` });
        await waitReady(page);
        const measured = await evaluate(page);
        expect(measured.field, `${width} field`).toBeGreaterThanOrEqual(180);
        expect(measured.overflow, `${width} overflow`).toBe(false);
        expect(measured.labelHidden, `${width} button label`).toBe(width <= 1279);
        const expected = measured.field >= 300 ? "Roboter, Hersteller, Einsatz" : "Roboter suchen";
        expect(measured.placeholder, `${width} ${measured.field}`).toBe(expected);
      }
    } finally {
      browser.kill("SIGKILL");
      server.kill("SIGKILL");
    }
  },
  30_000,
);

async function waitFor(url: string) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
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

  constructor(private socket: WebSocket) {
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: unknown };
      if (!message.id || !this.pending.has(message.id)) return;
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

async function evaluate(page: Cdp) {
  const result = (await page.send("Runtime.evaluate", {
    expression: `(() => {
      const input = document.querySelector("header .hdr-search input[name=q]");
      const html = document.documentElement;
      const label = document.querySelector("header .hdr-search .search-go .lbl");
      const overlay = document.querySelector("header .hdr-search .ph-select");
      const overlayShown = overlay ? getComputedStyle(overlay).display !== "none" : false;
      const nativeShown = input ? getComputedStyle(input, "::placeholder").color !== "rgba(0, 0, 0, 0)" && getComputedStyle(input, "::placeholder").color !== "transparent" : false;
      return {
        field: input ? Math.round(input.getBoundingClientRect().width) : 0,
        overflow: html.scrollWidth > html.clientWidth + 1,
        labelHidden: label ? getComputedStyle(label).display === "none" : false,
        placeholder: overlayShown ? overlay.textContent.trim() : nativeShown ? input.getAttribute("placeholder") : ""
      };
    })()`,
    returnByValue: true,
  })) as { result?: { value?: { field: number; overflow: boolean; labelHidden: boolean; placeholder: string } } };
  return result.result?.value ?? { field: 0, overflow: true, labelHidden: false, placeholder: "" };
}
