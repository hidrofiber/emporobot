import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { publishedSeedListings } from "@/lib/sample-catalog";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const enabled = process.env.REQUIRE_CONSUMER_LAYOUT === "1";
const axeSource = existsSync(path.join(root, "node_modules/axe-core/axe.min.js"))
  ? readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8")
  : "";
const chrome = [
  "/opt/google/chrome/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].some((file) => existsSync(file));

const privat = publishedSeedListings().find((row) => row.sellerType === "privat");
const dealer = publishedSeedListings().find((row) => row.sellerType === "haendler");
const plusVat = publishedSeedListings().find((row) => row.vatMode === "plus_vat");

test.skipIf(!enabled || !chrome)("listing, enquiry and registration stay inside the viewport", async () => {
  if (!privat || !dealer || !plusVat) throw new Error("missing sample listings");
  const sample = path.join(root, "out/de/registrieren/index.html");
  if (!existsSync(sample)) throw new Error("out/ is missing");
  const server = await serveStatic(path.join(root, "out"));
  const launched = await launchHeadlessChrome("consumer-layout");
  if (!launched.ok) throw new Error(launched.reason);
  const session = launched.session;
  const routes = [
    `/de/angebot/${privat.id}/`,
    `/en/angebot/${privat.id}/`,
    `/de/anfrage/${privat.id}/`,
    `/en/anfrage/${privat.id}/`,
    `/de/angebot/${dealer.id}/`,
    `/de/angebot/${plusVat.id}/`,
    `/en/angebot/${plusVat.id}/`,
    `/de/registrieren/`,
    `/en/registrieren/`,
    `/de/suche/`,
    `/en/suche/`,
  ];
  try {
    if (axeSource) await session.install(axeSource);
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      await session.setViewport(viewport.width, viewport.height);
      for (const theme of ["light", "dark"] as const) {
        for (const route of routes) {
          session.resetPageLog();
          const url = `http://127.0.0.1:${server.port}${route}`;
          const response = await fetch(url);
          expect(response.status, route).toBe(200);
          await session.goto(url);
          if (route.endsWith("/suche/")) {
            await session.evaluate(`new Promise((resolve, reject) => {
              let tries = 0;
              const tick = () => {
                if (document.querySelector("aside h2")) resolve(true);
                else if (tries++ > 80) reject(new Error("search filters did not hydrate"));
                else setTimeout(tick, 50);
              };
              tick();
            })`);
          }
          await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
          const measured = await session.evaluate<{
            overflow: boolean;
            scrollWidth: number;
            clientWidth: number;
            text: string;
            age: boolean;
            terms: string;
            report: string;
            underline: boolean;
            headingJump: boolean;
            footerMin: number;
            footerMinWidth: number;
            footerLinks: number;
            columnMin: number;
            sale: string;
            ctaHeight: number;
            ctaDisabled: boolean;
            badges: number;
            bannerHue: number | null;
            footerSample: boolean;
            describedBy: boolean;
            columnOverlap: number;
            legalOverlap: number;
            linkMinWidth: number;
            ctaContrast: number;
            bannerBeforeGallery: boolean;
          }>(`(() => {
            const html = document.documentElement;
            const main = document.querySelector("main");
            const footer = document.querySelector("footer");
            const terms = footer ? footer.querySelector('a[href*="/agb"]') : null;
            const report = footer ? footer.querySelector('a[href*="betreff=dsa"]') : null;
            const noteLink = document.querySelector("[data-private-sale-notice] a");
            const footerLinks = [...document.querySelectorAll(".ftr-base nav a")];
            const columnLinks = [...document.querySelectorAll(".ftr ul a")];
            const banner = document.querySelector("[data-sample-sale-banner]");
            const cta = document.querySelector(".price-actions .btn, .form-card .btn");
            const reasonId = cta ? cta.getAttribute("aria-describedby") : "";
            const overlapOf = (nodes) => {
              const boxes = nodes.map((node) => node.getBoundingClientRect());
              let max = 0;
              for (let i = 0; i < boxes.length; i += 1) {
                for (let j = i + 1; j < boxes.length; j += 1) {
                  const a = boxes[i];
                  const b = boxes[j];
                  const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                  const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                  if (ox > 0.5 && oy > 0.5) max = Math.max(max, Math.min(ox, oy));
                }
              }
              return max;
            };
            const lum = (color) => {
              const match = String(color).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
              if (!match) return 0;
              const lin = [match[1], match[2], match[3]].map((value) => {
                const channel = Number(value) / 255;
                return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
              });
              return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
            };
            const contrastOf = (fg, bg) => {
              const hi = Math.max(lum(fg), lum(bg));
              const lo = Math.min(lum(fg), lum(bg));
              return (hi + 0.05) / (lo + 0.05);
            };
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
            const levels = [...document.querySelectorAll("main h1, main h2, main h3, main h4")].map((node) => Number(node.tagName.slice(1)));
            let headingJump = false;
            for (let index = 1; index < levels.length; index += 1) {
              if ((levels[index] ?? 0) > (levels[index - 1] ?? 0) + 1) headingJump = true;
            }
            return {
              overflow: html.scrollWidth > html.clientWidth + 1,
              scrollWidth: html.scrollWidth,
              clientWidth: html.clientWidth,
              text: main ? main.textContent || "" : "",
              age: Boolean(main && main.querySelector('input[name="age"]')),
              terms: terms ? (terms.textContent || "").trim() : "",
              report: report ? report.getAttribute("href") || "" : "",
              underline: Boolean(noteLink && getComputedStyle(noteLink).textDecorationLine.includes("underline")),
              headingJump,
              footerLinks: footerLinks.length,
              footerMin: footerLinks.length ? Math.min(...footerLinks.map((node) => node.getBoundingClientRect().height)) : 0,
              footerMinWidth: footerLinks.length ? Math.min(...footerLinks.map((node) => node.getBoundingClientRect().width)) : 0,
              columnMin: columnLinks.length ? Math.min(...columnLinks.map((node) => node.getBoundingClientRect().height)) : 0,
              sale: banner ? (banner.textContent || "").trim() : "",
              ctaHeight: cta ? Math.round(cta.getBoundingClientRect().height) : 0,
              ctaDisabled: Boolean(cta && cta.disabled),
              badges: document.querySelectorAll(".sample-badge").length,
              bannerHue: banner ? hueOf(getComputedStyle(banner).backgroundColor) : null,
              footerSample: /Beispieldaten|Sample data/.test(footer ? footer.textContent || "" : ""),
              describedBy: Boolean(reasonId && document.getElementById(reasonId)),
              columnOverlap: overlapOf(columnLinks),
              legalOverlap: overlapOf(footerLinks),
              linkMinWidth: [...columnLinks, ...footerLinks].length
                ? Math.min(...[...columnLinks, ...footerLinks].map((node) => node.getBoundingClientRect().width))
                : 0,
              ctaContrast: cta ? contrastOf(getComputedStyle(cta).color, getComputedStyle(cta).backgroundColor) : 0,
              bannerBeforeGallery: Boolean(
                banner &&
                  document.querySelector(".det-gal") &&
                  document.querySelector(".crumbs") &&
                  banner.getBoundingClientRect().bottom <= document.querySelector(".det-gal").getBoundingClientRect().top + 1 &&
                  banner.getBoundingClientRect().top >= document.querySelector(".crumbs").getBoundingClientRect().bottom - 1,
              ),
            };
          })()`);
          const where = `${route} ${viewport.width} ${theme}`;
          expect(measured.overflow, `${where} ${measured.scrollWidth}/${measured.clientWidth}`).toBe(false);
          expect(measured.headingJump, where).toBe(false);
          expect(session.exceptions, where).toEqual([]);
          expect(measured.footerLinks, where).toBeGreaterThanOrEqual(5);
          expect(measured.footerMin, where).toBeGreaterThanOrEqual(44);
          expect(measured.columnMin, where).toBeGreaterThanOrEqual(44);
          expect(measured.footerSample, where).toBe(true);
          expect(measured.columnOverlap, where).toBe(0);
          expect(measured.legalOverlap, where).toBe(0);
          expect(measured.linkMinWidth, where).toBeGreaterThanOrEqual(44);
          if (viewport.width < 640) expect(measured.footerMinWidth, where).toBeGreaterThanOrEqual(44);
          expect(measured.terms, where).toMatch(/Nutzungsbedingungen|Terms of Use/);
          expect(measured.report, where).toContain("betreff=dsa");
          if (route.includes("/angebot/") || route.includes("/anfrage/")) {
            expect(measured.sale, where).toMatch(/Beispielinserat – nicht kaufbar|Sample listing – not for sale/);
            expect(measured.text, where).toMatch(/Noch nicht verfügbar|Not available yet/);
            expect(measured.text, where).not.toMatch(/Anfrage aufgenommen|Enquiry received/);
            expect(measured.ctaDisabled, where).toBe(true);
            expect(measured.describedBy, where).toBe(true);
            expect(measured.ctaContrast, where).toBeGreaterThanOrEqual(4.5);
            if (viewport.width < 640) {
              expect(measured.ctaHeight, where).toBeGreaterThanOrEqual(44);
              if (route.includes("/angebot/")) expect(measured.bannerBeforeGallery, where).toBe(true);
            }
            if (measured.bannerHue != null) {
              expect(measured.bannerHue >= 170 && measured.bannerHue <= 300, `${where} hue ${measured.bannerHue}`).toBe(false);
            }
            if (axeSource) {
              const violations = await session.evaluate<string[]>(`axe.run(document, { resultTypes: ["violations"] }).then((result) => result.violations.map((item) => item.id + ": " + item.nodes.slice(0, 2).map((node) => node.html.slice(0, 140)).join(" || ")))`);
              expect(violations, where).toEqual([]);
            }
          }
          if (route.includes(`/angebot/${privat.id}`) || route.includes(`/anfrage/${privat.id}`)) {
            expect(measured.text, where).toMatch(/Privatverkauf:|Private sale:/);
            expect(measured.text, where).toMatch(/Abschnitt 8|Section 8/);
            if (route.includes(`/angebot/${privat.id}`)) expect(measured.underline, where).toBe(true);
          }
          if (route.endsWith("/suche/")) {
            expect(measured.badges, where).toBeGreaterThan(0);
          }
          if (plusVat && route.includes(`/angebot/${plusVat.id}`)) {
            expect(measured.text, where).toMatch(/Angebot nur für Unternehmer|Business customers only/);
            expect(measured.text, where).toMatch(/zzgl\. MwSt\.|plus VAT/);
            expect(measured.text, where).toMatch(/Beispiel|Sample/);
          }
          if (route.endsWith("/suche/")) {
            expect(measured.text, where).toMatch(/Angebot nur für Unternehmer|Business customers only/);
            expect(measured.text, where).toMatch(/zzgl\. MwSt\.|plus VAT/);
            expect(measured.text, where).toMatch(/Silbernaht/);
            if (axeSource) {
              const violations = await session.evaluate<string[]>(`axe.run(document, { resultTypes: ["violations"] }).then((result) => result.violations.map((item) => item.id + ": " + item.nodes.slice(0, 2).map((node) => node.html.slice(0, 140)).join(" || ")))`);
              expect(violations, where).toEqual([]);
            }
          }
          if (route.includes(`/angebot/${dealer.id}`)) {
            expect(measured.text, where).not.toMatch(/Privatverkauf:|Private sale:/);
          }
          if (route.includes("/registrieren/") && measured.age) {
            expect(measured.text, where).toMatch(/mindestens 18 Jahre|at least 18 years/);
            expect(measured.text, where).toMatch(/Nutzungsbedingungen|Terms of Use/);
          }
        }
      }
    }
  } finally {
    await session.close();
    await server.close();
  }
}, 120_000);
