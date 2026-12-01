import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { CatalogEmpty, ListingMissing } from "@/components/catalog-empty";
import { SellerDisclosure } from "@/components/seller-disclosure";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const home = path.join(root, "out/de/index.html");
const built = existsSync(home) && readFileSync(home, "utf8").includes("/emporobot/_next");

test("empty and missing states render the public copy", () => {
  const empty = renderToStaticMarkup(
    createElement(CatalogEmpty, {
      title: "Noch keine Inserate veröffentlicht",
      text: "Sobald ein Inserat freigegeben ist, erscheint es hier.",
      cta: "Ersten Roboter inserieren",
      ctaHref: "/de/inserat/",
      examples: "Beispiel-Inserate ansehen",
      examplesHref: "/de/beispiele/",
    }),
  );
  expect(empty).toContain("Noch keine Inserate veröffentlicht");
  expect(empty).toContain('href="/de/inserat/"');
  expect(empty).toContain('href="/de/beispiele/"');
  const missing = renderToStaticMarkup(
    createElement(ListingMissing, {
      title: "Listing not found",
      text: "This listing is not published, or the link is not valid.",
      search: "Back to search",
      searchHref: "/en/suche/",
    }),
  );
  expect(missing).toContain("Listing not found");
  expect(missing).toContain('href="/en/suche/"');
  const dealer = renderToStaticMarkup(
    createElement(SellerDisclosure, {
      seller: {
        userId: "11111111-1111-4111-8111-111111111111",
        displayName: "Ada",
        accountType: "dealer",
        companyName: "Ada Robotics",
        vatId: "DE123",
        countryCode: "DE",
        city: "Bonn",
      },
      location: "Bonn, DE",
      dealerLabel: "Gewerblicher Anbieter / Händler",
      privateLabel: "Privater Anbieter",
      vatLabel: "USt-IdNr.",
      locationLabel: "Standort",
    }),
  );
  expect(dealer).toContain('data-seller-type="dealer"');
  expect(dealer).toContain("Gewerblicher Anbieter / Händler");
  expect(dealer).toContain("Ada Robotics");
  expect(dealer).toContain("DE123");
});

test.skipIf(!built)(
  "catalog pages stay inside 390 and 1280 in both themes and locales",
  async () => {
    const serve = path.join("/tmp", "emporobot-m3-serve");
    mkdirSync(serve, { recursive: true });
    const link = path.join(serve, "emporobot");
    if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    const server = await serveStatic(serve);
    const launched = await launchHeadlessChrome("m3-catalog");
    expect(launched.ok, launched.ok ? "" : launched.reason).toBe(true);
    if (!launched.ok) return;
    const session = launched.session;
    const routes = [
      "de/",
      "en/",
      "de/suche/",
      "en/suche/",
      "de/kategorie/industrial/",
      "en/kategorie/drone/",
      "de/angebot/d1000000-0000-4000-8000-000000000002/",
      "en/angebot/?slug=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    ];
    try {
      for (const viewport of [
        { width: 390, height: 844, mobile: true },
        { width: 1280, height: 800, mobile: false },
      ]) {
        await session.evaluate("1");
        const raw = session as unknown as { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } };
        await raw.cdp.send("Emulation.setDeviceMetricsOverride", {
          width: viewport.width,
          height: viewport.height,
          deviceScaleFactor: 1,
          mobile: viewport.mobile,
        });
        for (const theme of ["light", "dark"]) {
          for (const route of routes) {
            session.resetPageLog();
            await session.goto(`http://127.0.0.1:${server.port}/emporobot/${route}`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            if (route.includes("angebot/?slug=")) {
              await session.evaluate(`new Promise((resolve) => {
                const tick = () => {
                  if (document.querySelector("[data-listing-missing]")) resolve(true);
                  else setTimeout(tick, 50);
                };
                tick();
              })`);
            }
            const measured = await session.evaluate<{ overflow: boolean; header: number; missing: string }>(
              `(() => {
                const html = document.documentElement;
                const header = document.querySelector(".hdr-row");
                const missing = document.querySelector("[data-listing-missing] h1");
                return {
                  overflow: html.scrollWidth > html.clientWidth + 1,
                  header: header ? Math.round(header.getBoundingClientRect().height) : 0,
                  missing: missing ? missing.textContent.trim() : ""
                };
              })()`,
            );
            const where = `${route} ${viewport.width} ${theme}`;
            expect(measured.overflow, where).toBe(false);
            expect(measured.header, where).toBeGreaterThan(0);
            if (viewport.width === 1280) expect(measured.header, where).toBeLessThanOrEqual(68);
            if (route.includes("slug=")) {
              expect(measured.missing, where).toMatch(/Inserat nicht gefunden|Listing not found/);
            }
            if (route.startsWith("de/angebot/d")) {
              const filled = await session.evaluate<{ gapX: number; gapY: number; fit: string }>(
                `new Promise((resolve) => {
                  const frame = document.querySelector(".gal-main");
                  if (!frame) {
                    resolve({ gapX: 999, gapY: 999, fit: "missing" });
                    return;
                  }
                  const img = document.createElement("img");
                  img.alt = "";
                  let settled = false;
                  const finish = () => {
                    if (settled) return;
                    settled = true;
                    const box = img.getBoundingClientRect();
                    resolve({
                      gapX: Math.abs(frame.clientWidth - box.width),
                      gapY: Math.abs(frame.clientHeight - box.height),
                      fit: getComputedStyle(img).objectFit
                    });
                  };
                  img.addEventListener("load", finish, { once: true });
                  img.addEventListener("error", finish, { once: true });
                  img.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
                  frame.replaceChildren(img);
                  if (img.complete) finish();
                })`,
              );
              expect(filled.fit, where).toBe("cover");
              expect(filled.gapX, where).toBeLessThanOrEqual(1);
              expect(filled.gapY, where).toBeLessThanOrEqual(1);
            }
            expect(session.exceptions, where).toEqual([]);
          }
        }
      }

      const empty = renderToStaticMarkup(
        createElement(CatalogEmpty, {
          title: "Noch keine Inserate veröffentlicht",
          text: "Sobald ein Inserat freigegeben ist, erscheint es hier.",
          cta: "Ersten Roboter inserieren",
          ctaHref: "/emporobot/de/inserat/",
          examples: "Beispiel-Inserate ansehen",
          examplesHref: "/emporobot/de/beispiele/",
        }),
      );
      for (const viewport of [
        { width: 390, height: 844, mobile: true },
        { width: 1280, height: 800, mobile: false },
      ]) {
        const raw = session as unknown as { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } };
        await raw.cdp.send("Emulation.setDeviceMetricsOverride", {
          width: viewport.width,
          height: viewport.height,
          deviceScaleFactor: 1,
          mobile: viewport.mobile,
        });
        for (const theme of ["light", "dark"]) {
          for (const route of ["de/", "en/"]) {
            await session.goto(`http://127.0.0.1:${server.port}/emporobot/${route}`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            await session.evaluate(`(() => {
              const slot = document.querySelector("#angebote") || document.querySelector("main");
              slot.innerHTML = ${JSON.stringify(empty)};
            })()`);
            const measured = await session.evaluate<{ overflow: boolean; link: number }>(
              `(() => {
                const link = document.querySelector("[data-catalog-empty] a.sec-link");
                return {
                  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                  link: link ? Math.round(link.getBoundingClientRect().height) : 0
                };
              })()`,
            );
            const where = `empty ${route} ${viewport.width} ${theme}`;
            expect(measured.overflow, where).toBe(false);
            expect(measured.link, where).toBeGreaterThanOrEqual(viewport.width >= 1280 ? 36 : 44);
          }
        }
      }
    } finally {
      await session.close();
      await server.close();
    }
  },
  180_000,
);
