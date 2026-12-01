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
        `--user-data-dir=/tmp/emporobot-header-field-${process.pid}`,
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
      const pages = [
        { path: "/emporobot/de/suche/", short: "Roboter suchen", long: "Roboter, Hersteller, Einsatz", all: "Alle", full: "Alle Kategorien" },
        { path: "/emporobot/en/suche/", short: "Search robots", long: "Robot, maker, use", all: "All", full: "All categories" },
        {
          path: "/emporobot/de/angebot/d1000000-0000-4000-8000-000000000002/",
          short: "Roboter suchen",
          long: "Roboter, Hersteller, Einsatz",
          all: "Alle",
          full: "Alle Kategorien",
        },
        {
          path: "/emporobot/en/angebot/d1000000-0000-4000-8000-000000000002/",
          short: "Search robots",
          long: "Robot, maker, use",
          all: "All",
          full: "All categories",
        },
        { path: "/emporobot/de/auth/callback/", short: "Roboter suchen", long: "Roboter, Hersteller, Einsatz", all: "Alle", full: "Alle Kategorien" },
        { path: "/emporobot/en/auth/callback/", short: "Search robots", long: "Robot, maker, use", all: "All", full: "All categories" },
      ];
      for (const width of [1152, 1200, 1279, 1280, 1440]) {
        await cdp.send("Browser.setWindowBounds", {
          windowId: window.windowId,
          bounds: { width, height: 900, windowState: "normal" },
        });
        for (const item of pages) {
          await page.send("Page.navigate", { url: `http://127.0.0.1:${port}${item.path}` });
          await waitReady(page);
          const wanted = width <= 1279 ? item.all : item.full;
          for (let attempt = 0; attempt < 20; attempt += 1) {
            const probe = await evaluate(page);
            if (probe.selected === wanted) break;
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
          for (const theme of ["light", "dark"]) {
            await page.send("Runtime.evaluate", {
              expression: `document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`,
            });
            const measured = await evaluate(page);
            const where = `${item.path} ${width} ${theme}`;
            expect(measured.visible, where).toBe(1);
            expect(measured.field, where).toBeGreaterThanOrEqual(width >= 1280 ? 160 : 180);
            expect(measured.overflow, where).toBe(false);
            const expected = measured.field >= 300 ? item.long : item.short;
            expect(measured.placeholder, `${where} ${measured.field}`).toBe(expected);
            if (width <= 1279) expect(measured.selected, where).toBe(item.all);
            else expect(measured.selected, where).toBe(item.full);
          }
        }
      }
      for (const width of [320, 375, 1024, 1232]) {
        await cdp.send("Browser.setWindowBounds", {
          windowId: window.windowId,
          bounds: { width, height: 900, windowState: "normal" },
        });
        await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/emporobot/de/suche/` });
        await waitReady(page);
        const measured = await evaluate(page);
        expect(measured.overflow, `overflow ${width}`).toBe(false);
        if (width <= 375) expect(measured.placeholder, `placeholder ${width}`).toBe("Suchen");
      }
    } finally {
      browser.kill("SIGKILL");
      server.kill("SIGKILL");
    }
  },
  60_000,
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
      const short = document.querySelector("header .hdr-search .ph-short");
      const overlay = document.querySelector("header .hdr-search .ph-select");
      const shortShown = short ? getComputedStyle(short).display !== "none" : false;
      const overlayShown = overlay ? getComputedStyle(overlay).display !== "none" : false;
      const nativeColor = input ? getComputedStyle(input, "::placeholder").color : "";
      const nativeShown = nativeColor !== "" && nativeColor !== "transparent" && !/rgba\\(\\s*0,\\s*0,\\s*0,\\s*0\\s*\\)/.test(nativeColor);
      const select = document.querySelector("header select[name=kategorie]");
      const placeholder = shortShown
        ? (short.textContent || "").trim()
        : overlayShown
          ? (overlay.textContent || "").trim()
          : nativeShown
            ? input.getAttribute("placeholder")
            : "";
      return {
        field: input ? Math.round(input.getBoundingClientRect().width) : 0,
        overflow: html.scrollWidth > html.clientWidth + 1,
        labelHidden: label ? getComputedStyle(label).display === "none" : false,
        visible: (shortShown ? 1 : 0) + (overlayShown ? 1 : 0) + (nativeShown ? 1 : 0),
        placeholder,
        selected: select?.selectedOptions?.[0]?.textContent?.trim() ?? ""
      };
    })()`,
    returnByValue: true,
  })) as {
    result?: {
      value?: { field: number; overflow: boolean; labelHidden: boolean; visible: number; placeholder: string; selected: string };
    };
  };
  return (
    result.result?.value ?? { field: 0, overflow: true, labelHidden: false, visible: 0, placeholder: "", selected: "" }
  );
}
