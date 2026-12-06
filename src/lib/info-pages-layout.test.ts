import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const slugs = ["ueber-uns", "fuer-haendler", "versand-und-zoll", "hilfe"] as const;
const builtPage = path.join(root, "out/de/ueber-uns/index.html");
const built = existsSync(builtPage);
const chrome = [
  "/opt/google/chrome/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].some((file) => existsSync(file));

const titles = {
  de: {
    "ueber-uns": "Über uns · Emporobot",
    "fuer-haendler": "Für Händler · Emporobot",
    "versand-und-zoll": "Versand und Zoll · Emporobot",
    hilfe: "Hilfe · Emporobot",
  },
  en: {
    "ueber-uns": "About · Emporobot",
    "fuer-haendler": "For dealers · Emporobot",
    "versand-und-zoll": "Shipping and customs · Emporobot",
    hilfe: "Help · Emporobot",
  },
} as const;

function alternateHref(html: string, lang: string) {
  const tags = html.match(/<link\b[^>]*>/gi) ?? [];
  const tag = tags.find((item) => new RegExp(`hreflang="${lang}"`, "i").test(item));
  return tag?.match(/href="([^"]+)"/i)?.[1] ?? "";
}

test.skipIf(!built)("built info pages expose the spec titles, hreflang and footer links", () => {
  const sample = readFileSync(builtPage, "utf8");
  const pagesPrefix = sample.includes("/emporobot/_next");
  const prefix = pagesPrefix ? "/emporobot" : "";
  for (const locale of ["de", "en"] as const) {
    for (const slug of slugs) {
      const file = path.join(root, "out", locale, slug, "index.html");
      const html = readFileSync(file, "utf8");
      const where = `${locale}/${slug}`;
      const head = html.toLowerCase();
      expect(html, where).toContain(`<title>${titles[locale][slug]}</title>`);
      expect(head, where).toContain('rel="canonical"');
      expect(html, where).toContain(`href="https://emporobot.com/${locale}/${slug}/"`);
      expect(html, where).toContain(`href="https://emporobot.com/de/${slug}/"`);
      expect(html, where).toContain(`href="https://emporobot.com/en/${slug}/"`);
      expect(head, where).toContain('hreflang="de"');
      expect(head, where).toContain('hreflang="en"');
      expect(head, where).toContain('hreflang="x-default"');
      expect(alternateHref(html, "x-default"), where).toBe(`https://emporobot.com/en/${slug}/`);
      expect(head, where).not.toContain("noindex");
      expect(head, where).toContain("index, follow");
      const main = sliceTag(html, "main");
      const footer = sliceTag(html, "footer");
      expect(main, where).not.toMatch(/Geschäftsführ/);
      expect(main, where).not.toMatch(/noch nicht rechtlich geprüft/i);
      expect(main, where).not.toMatch(/not yet legally reviewed/i);
      expect(html, where).not.toContain("/en/register");
      expect(html, where).not.toContain("/en/list");
      expect(footer, where).not.toContain("Noch nicht verfügbar");
      expect(footer, where).not.toContain("Not available yet");
      expect(footer, where).not.toContain("is-soon");
      for (const target of ["fuer-haendler", "versand-und-zoll", "ueber-uns", "hilfe", "beispiele", "impressum", "kontakt", "datenschutz", "agb"]) {
        expect(footer, `${where} ${target}`).toContain(`${prefix}/${locale}/${target}/`);
      }
      expect(footer, where).toContain("#vertrauen");
      expect(footer, where).toContain("#kategorien");
      if (slug === "hilfe") {
        expect(main, where).toContain("<details");
        expect(main, where).toContain('class="faq"');
        expect((main.match(/<details class="faq">/g) ?? []).length, where).toBe(11);
      }
      if (slug === "versand-und-zoll") {
        expect(main.indexOf('class="note"'), where).toBeGreaterThan(-1);
        expect(main.indexOf('class="note"'), where).toBeLessThan(
          main.indexOf(locale === "de" ? "Abholung vor Ort" : "Pickup on site"),
        );
      }
    }
  }
});

test.skipIf(!built || !chrome)(
  "info pages stay inside 390 and 1280, in both themes, with a native FAQ",
  async () => {
    const sample = readFileSync(builtPage, "utf8");
    const pagesPrefix = sample.includes("/emporobot/_next");
    const prefix = pagesPrefix ? "/emporobot" : "";
    const server = await serveStatic(pagesPrefix ? linkedPagesRoot() : path.join(root, "out"));
    const launched = await launchHeadlessChrome("info-pages");
    expect(launched.ok, launched.ok ? "" : launched.reason).toBe(true);
    if (!launched.ok) return;
    const session = launched.session;
    const raw = session as unknown as { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } };
    const origin = `http://127.0.0.1:${server.port}${prefix}`;
    try {
      for (const viewport of [
        { width: 390, height: 844, mobile: true },
        { width: 1280, height: 800, mobile: false },
      ]) {
        await raw.cdp.send("Emulation.setDeviceMetricsOverride", {
          width: viewport.width,
          height: viewport.height,
          deviceScaleFactor: 1,
          mobile: viewport.mobile,
        });
        for (const theme of ["light", "dark"] as const) {
          for (const locale of ["de", "en"] as const) {
            for (const slug of slugs) {
              session.resetPageLog();
              const response = await fetch(`${origin}/${locale}/${slug}/`);
              expect(response.status, `${locale}/${slug}`).toBe(200);
              await session.goto(`${origin}/${locale}/${slug}/`);
              await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
              const measured = await session.evaluate<Measured>(MEASURE);
              const where = `${locale}/${slug} ${viewport.width} ${theme}`;
              expect(measured.overflow, `${where} ${measured.scrollWidth}/${measured.clientWidth}`).toBe(false);
              expect(measured.footerSoon, where).toBe(false);
              expect(measured.off, where).toBe(0);
              expect(measured.management, where).toBe(false);
              expect(measured.draft, where).toBe(false);
              expect(measured.h1.length, where).toBeGreaterThan(0);
              expect(measured.h1Font, where).not.toBe(measured.bodyFont);
              const foreign = measured.hosts.filter((host) => {
                const name = host.split(":")[0] ?? "";
                return name !== "127.0.0.1" && name !== "localhost" && name !== "";
              });
              expect(foreign, where).toEqual([]);
              if (measured.linkHue != null) {
                expect(measured.linkHue >= 170 && measured.linkHue <= 300, `${where} hue ${measured.linkHue}`).toBe(false);
              }
              expect(measured.enHref, where).toContain(`${prefix}/en/${slug}`);
              expect(measured.deHref, where).toContain(`${prefix}/de/${slug}`);
              expect(session.exceptions, where).toEqual([]);
              if (slug === "hilfe") {
                expect(measured.details, where).toBe(11);
                expect(measured.summaryMin, where).toBeGreaterThanOrEqual(44);
              } else {
                expect(measured.details, where).toBe(0);
              }
              if (slug === "fuer-haendler") {
                expect(measured.buttons.length, where).toBe(2);
                for (const button of measured.buttons) {
                  expect(button.height, `${where} ${button.text}`).toBeGreaterThanOrEqual(viewport.mobile ? 44 : 24);
                  expect(button.clipped, `${where} ${button.text}`).toBe(false);
                }
              }
              if (slug === "versand-und-zoll") {
                expect(measured.noteBeforeGuide, where).toBe(true);
                expect(measured.noteText.length, where).toBeGreaterThan(20);
              }
            }
          }
        }
      }

      await raw.cdp.send("Emulation.setDeviceMetricsOverride", {
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await session.goto(`${origin}/de/hilfe/?betreff=dsa`);
      const switched = await session.evaluate<string>(`new Promise((resolve) => {
        const started = performance.now();
        const tick = () => {
          const link = document.querySelector('.lang-switch a[hreflang="en"]');
          const value = link ? link.getAttribute("href") || "" : "";
          if (value.includes("betreff=dsa")) resolve(value);
          else if (performance.now() - started > 5000) resolve(value || "timeout");
          else setTimeout(tick, 50);
        };
        tick();
      })`);
      expect(switched).toContain(`${prefix}/en/hilfe/`);
      expect(switched).toContain("betreff=dsa");

      await session.goto(`${origin}/en/hilfe/?betreff=dsa`);
      const back = await session.evaluate<string>(`new Promise((resolve) => {
        const started = performance.now();
        const tick = () => {
          const link = document.querySelector('.lang-switch a[hreflang="de"]');
          const value = link ? link.getAttribute("href") || "" : "";
          if (value.includes("betreff=dsa")) resolve(value);
          else if (performance.now() - started > 5000) resolve(value || "timeout");
          else setTimeout(tick, 50);
        };
        tick();
      })`);
      expect(back).toContain(`${prefix}/de/hilfe/`);
      expect(back).toContain("betreff=dsa");

      await session.goto(`${origin}/de/hilfe/`);
      let focused = false;
      let shadow = "";
      for (let step = 0; step < 50; step += 1) {
        await raw.cdp.send("Input.dispatchKeyEvent", {
          type: "keyDown",
          key: "Tab",
          code: "Tab",
          windowsVirtualKeyCode: 9,
          nativeVirtualKeyCode: 9,
        });
        await raw.cdp.send("Input.dispatchKeyEvent", {
          type: "keyUp",
          key: "Tab",
          code: "Tab",
          windowsVirtualKeyCode: 9,
          nativeVirtualKeyCode: 9,
        });
        const state = await session.evaluate<{ tag: string; visible: boolean; shadow: string }>(`(() => {
          const el = document.activeElement;
          const summary = Boolean(el && el.tagName === "SUMMARY");
          return {
            tag: el ? el.tagName : "",
            visible: summary && el.matches(":focus-visible"),
            shadow: summary ? getComputedStyle(el).boxShadow : ""
          };
        })()`);
        if (state.visible) {
          focused = true;
          shadow = state.shadow;
          break;
        }
      }
      expect(focused).toBe(true);
      expect(shadow === "none" || shadow === "").toBe(false);
      await pressKey(raw, "Enter", "Enter", 13);
      await pressKey(raw, " ", "Space", 32);
      let opened = await session.evaluate<{ open: boolean; overflow: boolean }>(OPEN_STATE);
      if (!opened.open) {
        await session.evaluate(`if (document.activeElement && document.activeElement.tagName === "SUMMARY") document.activeElement.click()`);
        opened = await session.evaluate<{ open: boolean; overflow: boolean }>(OPEN_STATE);
      }
      expect(opened.open).toBe(true);
      expect(opened.overflow).toBe(false);

      await saveShots(session, raw, origin);
    } finally {
      await session.close();
      await server.close();
    }
  },
  180_000,
);

type Measured = {
  overflow: boolean;
  scrollWidth: number;
  clientWidth: number;
  footerSoon: boolean;
  off: number;
  management: boolean;
  draft: boolean;
  h1: string;
  h1Font: string;
  bodyFont: string;
  details: number;
  summaryMin: number;
  buttons: Array<{ text: string; height: number; clipped: boolean }>;
  noteBeforeGuide: boolean;
  noteText: string;
  enHref: string;
  deHref: string;
  hosts: string[];
  linkHue: number | null;
};

const MEASURE = `(() => {
  const html = document.documentElement;
  const footer = document.querySelector("footer");
  const footerText = footer ? footer.textContent || "" : "";
  const mainText = document.querySelector("main") ? document.querySelector("main").textContent || "" : "";
  const summaries = [...document.querySelectorAll("details.faq summary")];
  const buttons = [...document.querySelectorAll("main .form-actions .btn")];
  const note = document.querySelector("main .note");
  const guide = document.querySelector("main h2");
  const h1 = document.querySelector("main h1");
  const body = document.querySelector("main p");
  const link = document.querySelector("main .wrap a");
  const en = document.querySelector('.lang-switch a[hreflang="en"]');
  const de = document.querySelector('.lang-switch a[hreflang="de"]');
  const hosts = [...new Set(performance.getEntriesByType("resource").map((entry) => {
    try { return new URL(entry.name).host; } catch { return ""; }
  }))];
  const hueOf = (color) => {
    const match = String(color).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
    if (!match) return null;
    const channels = [match[1], match[2], match[3]].map((value) => Number(value) / 255);
    const max = Math.max(...channels);
    const min = Math.min(...channels);
    if (max - min < 0.08) return null;
    const delta = max - min;
    let hue;
    if (max === channels[0]) hue = ((channels[1] - channels[2]) / delta) % 6;
    else if (max === channels[1]) hue = (channels[2] - channels[0]) / delta + 2;
    else hue = (channels[0] - channels[1]) / delta + 4;
    hue = Math.round(hue * 60);
    if (hue < 0) hue += 360;
    return hue;
  };
  return {
    overflow: html.scrollWidth > html.clientWidth + 1,
    scrollWidth: html.scrollWidth,
    clientWidth: html.clientWidth,
    footerSoon: /Noch nicht verfügbar|Not available yet/.test(footerText),
    off: document.querySelectorAll("footer .is-soon, footer .soon-tag").length,
    management: /Geschäftsführ/.test(mainText),
    draft: /noch nicht rechtlich geprüft|not yet legally reviewed/i.test((document.querySelector("main") || {}).textContent || ""),
    h1: h1 ? h1.textContent.trim() : "",
    h1Font: h1 ? getComputedStyle(h1).fontFamily : "",
    bodyFont: body ? getComputedStyle(body).fontFamily : "",
    details: document.querySelectorAll("details.faq").length,
    summaryMin: summaries.length ? Math.min(...summaries.map((node) => node.getBoundingClientRect().height)) : 0,
    buttons: buttons.map((node) => ({
      text: (node.textContent || "").trim(),
      height: Math.round(node.getBoundingClientRect().height),
      clipped: node.scrollWidth > node.clientWidth + 1
    })),
    noteBeforeGuide: Boolean(note && guide && (note.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING)),
    noteText: note ? (note.textContent || "").trim() : "",
    enHref: en ? en.getAttribute("href") || "" : "",
    deHref: de ? de.getAttribute("href") || "" : "",
    hosts,
    linkHue: link ? hueOf(getComputedStyle(link).color) : null
  };
})()`;

const OPEN_STATE = `(() => ({
  open: [...document.querySelectorAll("details.faq")].some((node) => node.open),
  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
}))()`;

async function pressKey(
  raw: { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } },
  key: string,
  code: string,
  vk: number,
) {
  await raw.cdp.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key,
    code,
    windowsVirtualKeyCode: vk,
    nativeVirtualKeyCode: vk,
    text: key === "Enter" ? "\r" : " ",
  });
  await raw.cdp.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key,
    code,
    windowsVirtualKeyCode: vk,
    nativeVirtualKeyCode: vk,
  });
}

function sliceTag(html: string, tag: string) {
  const start = html.indexOf(`<${tag}`);
  const end = html.indexOf(`</${tag}>`, start);
  return start === -1 || end === -1 ? "" : html.slice(start, end + tag.length + 3);
}

function linkedPagesRoot() {
  const serve = path.join("/tmp", "emporobot-info-serve");
  mkdirSync(serve, { recursive: true });
  const link = path.join(serve, "emporobot");
  if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
  return serve;
}

async function saveShots(
  session: { goto: (url: string) => Promise<void>; evaluate: <T>(expression: string) => Promise<T> },
  raw: { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } },
  origin: string,
) {
  const dir = "/opt/cursor/artifacts";
  mkdirSync(dir, { recursive: true });
  const shoot = async (name: string) => {
    const result = (await raw.cdp.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 62,
      fromSurface: true,
    })) as { data?: string };
    if (result.data) writeFileSync(path.join(dir, name), Buffer.from(result.data, "base64"));
  };
  await raw.cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await session.goto(`${origin}/de/ueber-uns/`);
  await session.evaluate(`document.documentElement.setAttribute("data-theme", "light")`);
  await shoot("info-about-light-1280.jpg");
  await raw.cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await session.goto(`${origin}/de/ueber-uns/`);
  await session.evaluate(`document.documentElement.setAttribute("data-theme", "light")`);
  await shoot("info-about-light-390.jpg");
  await raw.cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await session.goto(`${origin}/de/hilfe/`);
  await session.evaluate(`document.documentElement.setAttribute("data-theme", "light");
    const item = document.querySelector("details.faq");
    if (item) { item.open = true; item.scrollIntoView({ block: "start" }); }`);
  await shoot("info-faq-open-light-1280.jpg");
  await session.goto(`${origin}/de/versand-und-zoll/`);
  await session.evaluate(`document.documentElement.setAttribute("data-theme", "light");
    const note = document.querySelector("main .note");
    if (note) note.scrollIntoView({ block: "start" });`);
  await shoot("info-shipping-disclaimer-light-1280.jpg");
}
