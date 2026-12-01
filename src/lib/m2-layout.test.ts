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
