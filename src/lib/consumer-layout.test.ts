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
          }>(`(() => {
            const html = document.documentElement;
            const main = document.querySelector("main");
            const footer = document.querySelector("footer");
            const terms = footer ? footer.querySelector('a[href*="/agb"]') : null;
            const report = footer ? footer.querySelector('a[href*="betreff=dsa"]') : null;
            const noteLink = document.querySelector("[data-private-sale-notice] a");
            const footerLinks = [...document.querySelectorAll(".ftr-base nav a")];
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
            };
          })()`);
          const where = `${route} ${viewport.width} ${theme}`;
          expect(measured.overflow, `${where} ${measured.scrollWidth}/${measured.clientWidth}`).toBe(false);
          expect(measured.headingJump, where).toBe(false);
          expect(session.exceptions, where).toEqual([]);
          expect(measured.footerLinks, where).toBeGreaterThanOrEqual(5);
          expect(measured.footerMin, where).toBeGreaterThanOrEqual(viewport.width < 640 ? 44 : 24);
          if (viewport.width < 640) expect(measured.footerMinWidth, where).toBeGreaterThanOrEqual(44);
          expect(measured.terms, where).toMatch(/Nutzungsbedingungen|Terms of Use/);
          expect(measured.report, where).toContain("betreff=dsa");
          if (route.includes(`/angebot/${privat.id}`) || route.includes(`/anfrage/${privat.id}`)) {
            expect(measured.text, where).toMatch(/Privatverkauf:|Private sale:/);
            expect(measured.text, where).toMatch(/Abschnitt 8|Section 8/);
            if (route.includes(`/angebot/${privat.id}`)) expect(measured.underline, where).toBe(true);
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
