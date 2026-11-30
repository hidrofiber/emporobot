import { readFileSync, existsSync, mkdirSync, symlinkSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();
const chrome = ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"].find((file) => existsSync(file));
const built = existsSync(path.join(root, "out/de/index.html"));
const axeSource = existsSync(path.join(root, "node_modules/axe-core/axe.min.js"))
  ? readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8")
  : "";

test.skipIf(!chrome || !built || !axeSource)(
  "the waitlist stays one column of fields at 375 and 1280 and passes dark contrast",
  async () => {
    const port = 4196;
    const serve = path.join("/tmp", "emporobot-waitlist-serve");
    mkdirSync(serve, { recursive: true });
    const link = path.join(serve, "emporobot");
    if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", serve], {
      stdio: "ignore",
    });
    const browser = spawn(
      chrome!,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--remote-debugging-port=9256",
        `--user-data-dir=/tmp/emporobot-waitlist-${process.pid}`,
        "about:blank",
      ],
      { stdio: "ignore" },
    );
    try {
      const version = await waitFor("http://127.0.0.1:9256/json/version");
      const browserWs = new WebSocket(version.webSocketDebuggerUrl as string);
      await opened(browserWs);
      const cdp = new Cdp(browserWs);
      const created = (await cdp.send("Target.createTarget", { url: "about:blank" })) as { targetId: string };
      const window = (await cdp.send("Browser.getWindowForTarget", { targetId: created.targetId })) as {
        windowId: number;
      };
      const list = (await (await fetch("http://127.0.0.1:9256/json/list")).json()) as {
        id: string;
        webSocketDebuggerUrl: string;
      }[];
      const pageWs = new WebSocket(list.find((item) => item.id === created.targetId)!.webSocketDebuggerUrl);
      await opened(pageWs);
      const page = new Cdp(pageWs);
      await page.send("Page.enable");
      await page.send("Page.addScriptToEvaluateOnNewDocument", { source: axeSource });

      for (const width of [375, 1280]) {
        await cdp.send("Browser.setWindowBounds", {
          windowId: window.windowId,
          bounds: { width, height: 900, windowState: "normal" },
        });
        for (const item of [
          { path: "/emporobot/de/", note: "noch nicht verfügbar" },
          { path: "/emporobot/en/", note: "not available yet" },
        ]) {
          await page.send("Page.navigate", { url: `http://127.0.0.1:${port}${item.path}` });
          await waitReady(page);
          for (const theme of ["light", "dark"]) {
            await page.send("Runtime.evaluate", {
              expression: `document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`,
            });
            const measured = await measure(page);
            const where = `${item.path} ${width} ${theme}`;
            expect(measured.overflow, where).toBe(false);
            expect(measured.note, where).toContain(item.note);
            expect(measured.note, where).not.toMatch(/Kürze|opens soon|Coming soon/i);
            expect(measured.fieldset, where).toBeGreaterThan(measured.form * 0.9);
            expect(measured.buttonHeight, where).toBeGreaterThanOrEqual(44);
            expect(measured.buttonHeight, where).toBeLessThan(80);
            expect(measured.checkHidden, where).toBe("none");
            expect(measured.checkShown, where).toBe("block");
            expect(measured.checkContrast, where).toBeGreaterThanOrEqual(4.5);
            expect(measured.buttonWidth, where).toBeGreaterThan(120);
            expect(measured.overlap, where).toBe(false);
            expect(measured.opacity, where).toBe(1);
            expect(measured.disabledColor, where).toBe(measured.tertiary);
            if (theme === "dark") {
              expect(measured.primaryContrast, where).toBeGreaterThanOrEqual(4.5);
              const axe = await axeContrast(page);
              expect(axe, where).toEqual([]);
            }
          }
        }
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

async function measure(page: Cdp) {
  const result = (await page.send("Runtime.evaluate", {
    expression: `(() => {
      const html = document.documentElement;
      const form = document.querySelector("#warteliste form");
      const set = document.querySelector("#warteliste fieldset");
      const email = document.querySelector("#warteliste input[name=email]");
      const button = document.querySelector("#warteliste button[type=submit]");
      const note = document.querySelector("#warteliste [role=status]");
      const primary = document.querySelector(".btn.btn-primary");
      const consent = document.querySelector(".waitlist-consent");
      const consentInput = consent ? consent.querySelector("input") : null;
      const mark = consent ? consent.querySelector("svg") : null;
      const hidden = mark ? getComputedStyle(mark).display : "missing";
      if (consentInput) consentInput.checked = true;
      const shown = mark ? getComputedStyle(mark).display : "missing";
      const markColor = mark ? getComputedStyle(mark).color : "rgb(0, 0, 0)";
      const markBg = mark ? getComputedStyle(mark.parentElement).backgroundColor : "rgb(0, 0, 0)";
      if (consentInput) consentInput.checked = false;
      const box = (node) => node ? node.getBoundingClientRect() : { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
      const emailBox = box(email);
      const buttonBox = box(button);
      const overlap = emailBox.width > 0 && buttonBox.width > 0 && emailBox.bottom > buttonBox.top + 1 && emailBox.top < buttonBox.bottom - 1 && emailBox.right > buttonBox.left + 1 && emailBox.left < buttonBox.right - 1;
      const style = button ? getComputedStyle(button) : null;
      const primaryStyle = primary ? getComputedStyle(primary) : null;
      const probe = document.createElement("span");
      probe.style.color = "var(--color-text-tertiary)";
      document.body.appendChild(probe);
      const tertiary = getComputedStyle(probe).color;
      probe.remove();
      const contrast = (fg, bg) => {
        const parse = (value) => {
          const match = value.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
          if (!match) return [0, 0, 0];
          return [Number(match[1]), Number(match[2]), Number(match[3])].map((channel) => {
            const c = channel / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
        };
        const lum = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
        const a = lum(parse(fg));
        const b = lum(parse(bg));
        const lighter = Math.max(a, b);
        const darker = Math.min(a, b);
        return (lighter + 0.05) / (darker + 0.05);
      };
      return {
        overflow: html.scrollWidth > html.clientWidth + 1,
        form: form ? Math.round(form.getBoundingClientRect().width) : 0,
        fieldset: set ? Math.round(set.getBoundingClientRect().width) : 0,
        buttonHeight: Math.round(buttonBox.height),
        buttonWidth: Math.round(buttonBox.width),
        overlap,
        opacity: style ? Number(style.opacity) : 0,
        disabledColor: style ? (style.webkitTextFillColor && style.webkitTextFillColor !== "rgba(0, 0, 0, 0)" ? style.webkitTextFillColor : style.color) : "",
        tertiary,
        note: note ? note.textContent.trim() : "",
        primaryContrast: primaryStyle ? contrast(primaryStyle.color, primaryStyle.backgroundColor) : 0,
        checkHidden: hidden,
        checkShown: shown,
        checkContrast: contrast(markColor, markBg)
      };
    })()`,
    returnByValue: true,
  })) as { result?: { value?: Measured } };
  return (
    result.result?.value ?? {
      overflow: true,
      form: 0,
      fieldset: 0,
      buttonHeight: 0,
      buttonWidth: 0,
      overlap: true,
      opacity: 0,
      disabledColor: "",
      tertiary: "",
      note: "",
      primaryContrast: 0,
      checkHidden: "missing",
      checkShown: "missing",
      checkContrast: 0,
    }
  );
}

async function axeContrast(page: Cdp) {
  const result = (await page.send("Runtime.evaluate", {
    expression: `axe.run({ include: [["#warteliste"], [".btn.btn-primary"]] }, { runOnly: { type: "rule", values: ["color-contrast"] }, resultTypes: ["violations"] }).then((report) => report.violations.map((item) => item.id + " " + item.nodes.map((node) => node.target.join(" ")).join(",")))`,
    awaitPromise: true,
    returnByValue: true,
  })) as { result?: { value?: string[] }; exceptionDetails?: { text?: string } };
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? "axe failed");
  return result.result?.value ?? ["axe-missing"];
}

type Measured = {
  overflow: boolean;
  form: number;
  fieldset: number;
  buttonHeight: number;
  buttonWidth: number;
  overlap: boolean;
  opacity: number;
  disabledColor: string;
  tertiary: string;
  note: string;
  primaryContrast: number;
  checkHidden: string;
  checkShown: string;
  checkContrast: number;
};
