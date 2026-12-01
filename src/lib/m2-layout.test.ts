import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const konto = path.join(root, "out/de/konto/index.html");
const built = existsSync(konto) && readFileSync(konto, "utf8").includes("/emporobot/_next");

test.skipIf(!built)(
  "account pages stay inside the viewport and the search header still fits",
  async () => {
    const serve = path.join("/tmp", "emporobot-m2-serve");
    mkdirSync(serve, { recursive: true });
    const link = path.join(serve, "emporobot");
    if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    const server = await serveStatic(serve);
    const launched = await launchHeadlessChrome("m2-layout");
    expect(launched.ok, launched.ok ? "" : launched.reason).toBe(true);
    if (!launched.ok) return;
    const session = launched.session;
    const raw = session as unknown as { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } };
    try {
      const pages = ["konto/", "konto/anfragen/", "konto/daten/", "inserat/"];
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
        for (const locale of [
          { code: "de", off: "Noch nicht verfügbar" },
          { code: "en", off: "Not available yet" },
        ]) {
          for (const theme of ["light", "dark"]) {
            for (const page of pages) {
              session.resetPageLog();
              await session.goto(`http://127.0.0.1:${server.port}/emporobot/${locale.code}/${page}`);
              await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
              const measured = await session.evaluate<{ overflow: boolean; off: string; inputs: number; small: string[] }>(
                `(() => {
                  const html = document.documentElement;
                  const main = document.querySelector("main");
                  const off = main?.querySelector(".off-note")?.textContent?.trim() ?? "";
                  const inputs = main ? main.querySelectorAll("input, textarea, select").length : -1;
                  const small = [];
                  for (const node of main ? main.querySelectorAll("a, button") : []) {
                    const box = node.getBoundingClientRect();
                    if (box.width < 1 || box.height < 1) continue;
                    if (box.width < 44 || box.height < 44) small.push(Math.round(box.width) + "x" + Math.round(box.height) + " " + (node.textContent || "").trim().slice(0, 32));
                  }
                  return { overflow: html.scrollWidth > html.clientWidth + 1, off, inputs, small };
                })()`,
              );
              const where = `${locale.code} ${page} ${viewport.width} ${theme}`;
              expect(measured.overflow, where).toBe(false);
              expect(measured.off, where).toBe(locale.off);
              expect(measured.inputs, where).toBe(0);
              if (viewport.mobile) expect(measured.small, where).toEqual([]);
              expect(session.blocked, where).toEqual([]);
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
      for (const locale of [
        { code: "de", full: "Alle Kategorien", placeholder: "Roboter suchen", logout: "Abmelden" },
        { code: "en", full: "All categories", placeholder: "Search robots", logout: "Sign out" },
      ]) {
        for (const signedIn of [false, true]) {
          await session.goto(`http://127.0.0.1:${server.port}/emporobot/${locale.code}/suche/`);
          await session.evaluate(`new Promise((resolve) => {
            const tick = () => {
              const select = document.querySelector(".search-cat select");
              const text = select && select.selectedOptions[0] ? select.selectedOptions[0].textContent.trim() : "";
              if (text === ${JSON.stringify(locale.full)}) resolve(true);
              else setTimeout(tick, 50);
            };
            tick();
          })`);
          if (signedIn) {
            await session.evaluate(`(() => {
              const nav = document.querySelector(".hdr-nav");
              const sell = nav.querySelector("a.btn-solid");
              const account = document.createElement("span");
              account.className = "hdr-account";
              account.innerHTML = '<a class="hdr-initials" href="/emporobot/${locale.code}/konto/" title="Hanna Yilmaz" aria-label="Hanna Yilmaz">HY</a><button type="button" class="btn btn-ghost login">${locale.logout}</button>';
              nav.insertBefore(account, sell);
            })()`);
          }
          const measured = await session.evaluate<{
            overflow: boolean;
            selected: string;
            cat: number;
            field: number;
            placeholder: string;
            gap: number;
            accountHref: string;
          }>(`(() => {
            const cat = document.querySelector(".search-cat");
            const select = document.querySelector(".search-cat select");
            const field = document.querySelector(".search-input");
            const input = document.querySelector(".search-input input");
            const go = document.querySelector(".search-go");
            const theme = document.querySelector(".hdr-nav .icon-btn");
            const account = document.querySelector("a.hdr-initials");
            return {
              overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
              selected: select.selectedOptions[0].textContent.trim(),
              cat: Math.round(cat.getBoundingClientRect().width),
              field: Math.round(field.getBoundingClientRect().width),
              placeholder: (() => {
                const overlay = document.querySelector(".search-input .ph-select");
                const shown = overlay && getComputedStyle(overlay).display !== "none";
                return shown ? overlay.textContent.trim() : input.getAttribute("placeholder");
              })(),
              gap: Math.round(theme.getBoundingClientRect().left - go.getBoundingClientRect().right),
              accountHref: account ? account.getAttribute("href") : "",
            };
          })()`);
          const where = `${locale.code} suche ${signedIn ? "in" : "out"} ${JSON.stringify(measured)}`;
          expect(measured.overflow, where).toBe(false);
          expect(measured.selected, where).toBe(locale.full);
          expect(measured.cat, where).toBeGreaterThanOrEqual(152);
          expect(measured.field, where).toBeGreaterThanOrEqual(160);
          expect(measured.placeholder, where).toBe(locale.placeholder);
          expect(Math.abs(measured.gap - 23), where).toBeLessThanOrEqual(8);
          if (signedIn) expect(measured.accountHref, where).toContain("/konto");
        }
      }
    } finally {
      await session.close();
      await server.close();
    }
  },
  120_000,
);

test.skipIf(!built)(
  "listing and account fields do not overlap their errors, checkboxes or actions",
  async () => {
    const serve = path.join("/tmp", "emporobot-m2-overlap");
    mkdirSync(serve, { recursive: true });
    const link = path.join(serve, "emporobot");
    if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    const server = await serveStatic(serve);
    const launched = await launchHeadlessChrome("m2-overlap");
    expect(launched.ok, launched.ok ? "" : launched.reason).toBe(true);
    if (!launched.ok) return;
    const session = launched.session;
    const raw = session as unknown as { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } };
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
        for (const locale of ["de", "en"]) {
          for (const theme of ["light", "dark"]) {
            await session.goto(`http://127.0.0.1:${server.port}/emporobot/${locale}/inserat/`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            const wizard = await session.evaluate<string[]>(overlapProbe("wizard"));
            expect(wizard, `${locale} inserat ${viewport.width} ${theme}`).toEqual([]);

            await session.goto(`http://127.0.0.1:${server.port}/emporobot/${locale}/konto/daten/`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            const details = await session.evaluate<string[]>(overlapProbe("details"));
            expect(details, `${locale} daten ${viewport.width} ${theme}`).toEqual([]);
            const dialog = await session.evaluate<string[]>(overlapProbe("dialog"));
            expect(dialog, `${locale} dialog ${viewport.width} ${theme}`).toEqual([]);
            if (theme === "light") {
              const contrast = await session.evaluate<number>(`(() => {
                const badge = document.createElement("span");
                badge.className = "badge badge-aktiv";
                badge.textContent = "Aktiv";
                document.querySelector("main")?.appendChild(badge);
                const style = getComputedStyle(badge);
                const ratio = contrastRatio(style.color, style.backgroundColor);
                badge.remove();
                return ratio;
                function contrastRatio(foreground, background) {
                  const lum = (color) => {
                    const match = color.match(/[\\d.]+/g).map(Number);
                    const channel = (value) => {
                      const scaled = value / 255;
                      return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
                    };
                    return 0.2126 * channel(match[0]) + 0.7152 * channel(match[1]) + 0.0722 * channel(match[2]);
                  };
                  const lighter = Math.max(lum(foreground), lum(background));
                  const darker = Math.min(lum(foreground), lum(background));
                  return (lighter + 0.05) / (darker + 0.05);
                }
              })()`);
              expect(contrast, `${locale} badge ${viewport.width}`).toBeGreaterThan(5);
            }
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

function overlapProbe(kind: "wizard" | "details" | "dialog") {
  const markup =
    kind === "dialog"
      ? `<div class="overlay account-layer" id="overlap-probe"><div class="dialog confirm-dialog" role="dialog"><div class="dialog-body"><div class="field"><label class="flabel">Type DELETE</label><input class="input confirm-type" value=""><p class="ferr">Type the word exactly.</p></div><label class="checkline"><input type="checkbox"><span>I have read the consequences.</span></label><div class="dialog-foot"><button class="btn btn-ghost" type="button">Cancel</button><button class="btn btn-danger" type="button">Delete account</button></div></div></div></div>`
      : `<form id="overlap-probe" class="${kind === "wizard" ? "wizard-form" : "account-form"} form-card"><div class="field"><label class="flabel">Category</label><select class="input"><option>Industrial</option></select><p class="ferr">Choose a category.</p></div><div class="field"><label class="flabel">Title</label><input class="input" value=""><p class="ferr">Enter a title.</p></div><div class="field"><label class="flabel">Maker</label><input class="input" value=""><p class="ferr">Enter the maker.</p></div><div class="form-actions"><button class="btn btn-ghost" type="button">Save as draft</button><button class="btn btn-primary" type="button">Continue</button></div></form>`;
  return `(() => {
    document.getElementById("overlap-probe")?.remove();
    const host = document.querySelector("main") || document.body;
    host.insertAdjacentHTML("beforeend", ${JSON.stringify(markup)});
    const root = document.getElementById("overlap-probe");
    const boxes = [...root.querySelectorAll(".field, .ferr, .checkline, .form-actions .btn, .dialog-foot .btn")].map((node) => {
      const rect = node.getBoundingClientRect();
      return { node, rect, kind: node.className };
    });
    const hits = [];
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        if (a.node.contains(b.node) || b.node.contains(a.node)) continue;
        const overlap = a.rect.left < b.rect.right - 1 && a.rect.right > b.rect.left + 1 && a.rect.top < b.rect.bottom - 1 && a.rect.bottom > b.rect.top + 1;
        if (overlap) hits.push(a.kind + " | " + b.kind);
      }
    }
    root.remove();
    return hits;
  })()`;
}
