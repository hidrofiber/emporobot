import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const home = path.join(root, "out/de/index.html");
const built = existsSync(home);

const COPY = {
  de: { badge: "Beispiel", cond: "Gebrauchsspuren", image: "Beispielbild" },
  en: { badge: "Sample", cond: "Visible wear", image: "Sample image" },
} as const;

function probe(locale: keyof typeof COPY) {
  const copy = COPY[locale];
  const card = (cond: string) =>
    `<article class="card shape-card"><a class="card-media" href="#probe"><span class="ex-tag">${copy.image}</span></a><div class="card-flags"><span class="sample-badge">${copy.badge}</span><span class="cond shape-badge">${cond}</span></div><button class="save shape-ctrl" type="button" aria-label="save"></button></article>`;
  return `<div class="wrap" data-badge-probe><div class="grid bento">${card(copy.cond)}${card(copy.cond)}${card(locale === "de" ? "Gut gebraucht" : "Good used")}${card(locale === "de" ? "Für Teile" : "For parts")}</div></div>`;
}

test.skipIf(!built)(
  "the sample badge does not cover the condition, save button, or example label",
  async () => {
    const prefixed = readFileSync(home, "utf8").includes("/emporobot/_next");
    const serveDir = path.join("/tmp", "emporobot-sample-badge");
    mkdirSync(serveDir, { recursive: true });
    const prefix = prefixed ? "/emporobot" : "";
    if (prefixed) {
      const link = path.join(serveDir, "emporobot");
      if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    }
    const server = await serveStatic(prefixed ? serveDir : path.join(root, "out"));
    const launched = await launchHeadlessChrome("sample-badge");
    expect(launched.ok, launched.ok ? "" : launched.reason).toBe(true);
    if (!launched.ok) return;
    const session = launched.session;
    const raw = session as unknown as { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } };
    try {
      for (const viewport of [
        { width: 1280, height: 800, mobile: false },
        { width: 390, height: 844, mobile: true },
      ]) {
        await raw.cdp.send("Emulation.setDeviceMetricsOverride", {
          width: viewport.width,
          height: viewport.height,
          deviceScaleFactor: 1,
          mobile: viewport.mobile,
        });
        for (const locale of ["de", "en"] as const) {
          for (const theme of ["light", "dark"]) {
            session.resetPageLog();
            await session.goto(`http://127.0.0.1:${server.port}${prefix}/${locale}/`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            await session.evaluate(`(() => {
              document.querySelector("[data-badge-probe]")?.remove();
              const host = document.querySelector("main") || document.body;
              host.insertAdjacentHTML("afterbegin", ${JSON.stringify(probe(locale))});
            })()`);
            const measured = await session.evaluate<{ hits: string[]; missing: number; overflow: boolean }>(
              `(() => {
                const hit = (a, b) => {
                  const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                  const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                  return x > 1 && y > 1;
                };
                const cards = [...document.querySelectorAll("article.card")].filter((card) => card.querySelector(".sample-badge"));
                const hits = [];
                let missing = 0;
                for (const [index, card] of cards.entries()) {
                  const badge = card.querySelector(".sample-badge");
                  const cond = card.querySelector(".cond");
                  const save = card.querySelector(".save");
                  const image = card.querySelector(".ex-tag");
                  const boxes = { badge, cond, save, image };
                  for (const [name, node] of Object.entries(boxes)) {
                    if (!node || node.getBoundingClientRect().width < 1) missing += 1;
                  }
                  if (!badge || !cond || !save || !image) continue;
                  const rect = {
                    badge: badge.getBoundingClientRect(),
                    cond: cond.getBoundingClientRect(),
                    save: save.getBoundingClientRect(),
                    image: image.getBoundingClientRect(),
                  };
                  for (const [left, right] of [["badge", "cond"], ["badge", "save"], ["badge", "image"], ["cond", "save"], ["cond", "image"], ["save", "image"]]) {
                    if (hit(rect[left], rect[right])) hits.push(index + ":" + left + "/" + right);
                  }
                }
                return {
                  hits,
                  missing,
                  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                };
              })()`,
            );
            const where = `${locale} ${viewport.width} ${theme}`;
            expect(measured.missing, where).toBe(0);
            expect(measured.hits, where).toEqual([]);
            expect(measured.overflow, where).toBe(false);
            expect(session.exceptions, where).toEqual([]);
          }
        }
      }
    } finally {
      await session.close();
      await server.close();
    }
  },
  120_000,
);
