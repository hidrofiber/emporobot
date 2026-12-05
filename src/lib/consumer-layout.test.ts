import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { publishedSeedListings } from "@/lib/sample-catalog";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const enabled = process.env.REQUIRE_CONSUMER_LAYOUT === "1";
const chrome = [
  "/opt/google/chrome/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].some((file) => existsSync(file));

const privat = publishedSeedListings().find((row) => row.sellerType === "privat");
const dealer = publishedSeedListings().find((row) => row.sellerType === "haendler");

test.skipIf(!enabled || !chrome)("listing, enquiry and registration stay inside the viewport", async () => {
  if (!privat || !dealer) throw new Error("missing sample listings");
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
    `/de/registrieren/`,
    `/en/registrieren/`,
  ];
  try {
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
          await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
          const measured = await session.evaluate<{
            overflow: boolean;
            scrollWidth: number;
            clientWidth: number;
            text: string;
            age: boolean;
            terms: string;
            report: string;
          }>(`(() => {
            const html = document.documentElement;
            const main = document.querySelector("main");
            const footer = document.querySelector("footer");
            const terms = footer ? footer.querySelector('a[href*="/agb"]') : null;
            const report = footer ? footer.querySelector('a[href*="betreff=dsa"]') : null;
            return {
              overflow: html.scrollWidth > html.clientWidth + 1,
              scrollWidth: html.scrollWidth,
              clientWidth: html.clientWidth,
              text: main ? main.textContent || "" : "",
              age: Boolean(main && main.querySelector('input[name="age"]')),
              terms: terms ? (terms.textContent || "").trim() : "",
              report: report ? report.getAttribute("href") || "" : "",
            };
          })()`);
          const where = `${route} ${viewport.width} ${theme}`;
          expect(measured.overflow, `${where} ${measured.scrollWidth}/${measured.clientWidth}`).toBe(false);
          expect(session.exceptions, where).toEqual([]);
          expect(measured.terms, where).toMatch(/Nutzungsbedingungen|Terms of Use/);
          expect(measured.report, where).toContain("betreff=dsa");
          if (route.includes(`/angebot/${privat.id}`) || route.includes(`/anfrage/${privat.id}`)) {
            expect(measured.text, where).toMatch(/Privatverkauf:|Private sale:/);
            expect(measured.text, where).toMatch(/Abschnitt 8|Section 8/);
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
