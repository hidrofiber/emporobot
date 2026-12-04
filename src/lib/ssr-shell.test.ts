import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { getHomeCatalog, publishedSeedListings } from "@/lib/sample-catalog";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();

function source(file: string) {
  return readFileSync(path.join(root, file), "utf8");
}

function h1Count(html: string) {
  return html.match(/<h1[\s>]/g)?.length ?? 0;
}

test("catalog shells keep one heading outside the client browser", () => {
  const search = source("src/app/(site)/[locale]/(public)/suche/page.tsx");
  const category = source("src/app/(site)/[locale]/(public)/kategorie/[slug]/page.tsx");
  const listing = source("src/app/(site)/[locale]/(public)/inserat/page.tsx");
  for (const page of [search, category]) {
    const intro = page.indexOf("<BrowseIntro");
    const suspense = page.indexOf("<Suspense");
    expect(intro, page.slice(0, 80)).toBeGreaterThan(-1);
    expect(intro).toBeLessThan(suspense);
  }
  expect(listing.indexOf("<h1>")).toBeGreaterThan(-1);
  expect(listing.indexOf("<h1>")).toBeLessThan(listing.indexOf("<Suspense"));
  expect(listing).toContain("Zum Start kostenlos");
  expect(source("src/components/live-browser.tsx")).not.toMatch(/<h1[\s>]/);
  expect(source("src/components/listing-wizard.tsx")).not.toMatch(/<h1[\s>]/);
});

test("the live home shows samples and the waitlist before the category anchor", () => {
  const home = source("src/components/live-home.tsx");
  const offers = home.indexOf('id="angebote"');
  const waitlist = home.indexOf("<WaitlistForm");
  const categories = home.indexOf('id="kategorien"');
  expect(offers).toBeGreaterThan(-1);
  expect(offers).toBeLessThan(waitlist);
  expect(waitlist).toBeLessThan(categories);
  expect(home).toContain("count > 0");
  expect(home).toContain("cta-steps");
  expect(home).toContain('t("ctaTime")');
  expect(home).toContain('t("liveEmptyCta")');
  expect(home.match(/id="warteliste"/g)).toBeNull();
  expect(home.match(/id="kategorien"/g)).toHaveLength(1);
  expect(home.match(/id="vertrauen"/g)).toHaveLength(1);

  const samples = getHomeCatalog().recommended.slice(0, 4);
  expect(samples).toHaveLength(4);
  const ids = new Set<string>(publishedSeedListings().map((row) => row.id));
  for (const sample of samples) expect(ids.has(sample.id), sample.id).toBe(true);
  expect(source("src/components/prelaunch-offers.tsx")).toContain("sampleCallout");
  expect(source("src/components/offer-card.tsx")).toContain("sample-badge");
});

const pages = [
  ["out/de/suche/index.html", "Suche"],
  ["out/en/suche/index.html", "Search"],
  ["out/de/kategorie/industrial/index.html", "Industrie"],
  ["out/en/kategorie/drone/index.html", "Drones"],
  ["out/de/inserat/index.html", "Inserat aufgeben"],
  ["out/en/inserat/index.html", "Create a listing"],
] as const;

const built = existsSync(path.join(root, pages[0][0]));

test.skipIf(!built)("exported shells have one h1 and are not an empty loading state", () => {
  for (const [file, heading] of pages) {
    const html = readFileSync(path.join(root, file), "utf8");
    expect(h1Count(html), file).toBe(1);
    expect(html, file).toContain(heading);
    expect(html, file).not.toMatch(/<main[^>]*>\s*<p[^>]*>Angebote werden geladen<\/p>\s*<\/main>/);
    expect(html, file).not.toMatch(/<main[^>]*class="wiz"[^>]*>\s*<\/main>/);
  }
  const listing = readFileSync(path.join(root, "out/de/inserat/index.html"), "utf8");
  expect(listing).toContain("Zum Start kostenlos");
  expect(listing).toContain("Startseite");
  const search = readFileSync(path.join(root, "out/de/suche/index.html"), "utf8");
  expect(search).toContain("Startseite");
});

const liveHome = path.join(root, "out/de/index.html");
const live = existsSync(liveHome) && readFileSync(liveHome, "utf8").includes("data-prelaunch");

test.skipIf(!live)("the live homepage prelaunch is in the static HTML and does not show a zero", () => {
  const de = readFileSync(path.join(root, "out/de/index.html"), "utf8");
  const en = readFileSync(path.join(root, "out/en/index.html"), "utf8");
  for (const html of [de, en]) {
    expect(h1Count(html)).toBe(1);
    expect(html).toContain("data-prelaunch");
    expect(html).toContain("sample-badge");
    expect(html).toContain('id="warteliste"');
    expect(html).toContain("cta-steps");
    expect(html).toContain('id="kategorien"');
    expect(html).toContain('id="vertrauen"');
    const tiles = html.match(/<div class="cat-txt">[\s\S]*?<\/div>/g) ?? [];
    expect(tiles).toHaveLength(5);
    for (const tile of tiles) expect(tile).not.toContain(">0<");
    const links = [...html.matchAll(/href="([^"]*\/angebot\/d1000000-[^"]+)"/g)].map((match) => match[1] ?? "");
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const href of links) {
      const relative = href.replace(/^\/emporobot/, "").replace(/^\//, "").replace(/\/$/, "");
      expect(existsSync(path.join(root, "out", relative, "index.html")), href).toBe(true);
    }
  }
  expect(de).toContain("Noch keine Inserate veröffentlicht");
  expect(de).toContain(">Beispiel<");
  expect(de).toContain("Ersten Roboter inserieren");
  expect(de).toContain("Dauert etwa 5 Minuten");
  expect(en).toContain("No listings published yet");
  expect(en).toContain(">Sample<");
  expect(en).toContain("List the first robot");
  expect(en).toContain("Takes about 5 minutes");
  expect(readFileSync(path.join(root, "out/de/suche/index.html"), "utf8")).toContain(
    "Veröffentlichte Inserate erscheinen hier nach der Freigabe.",
  );
  expect(readFileSync(path.join(root, "out/en/kategorie/drone/index.html"), "utf8")).toContain(
    "Published listings appear here once they are approved.",
  );
});

test.skipIf(!live)(
  "live prelaunch pages stay inside 390 and 1280 in both themes",
  async () => {
    const prefixed = readFileSync(liveHome, "utf8").includes("/emporobot/_next");
    const serveDir = path.join("/tmp", "emporobot-live-shell");
    mkdirSync(serveDir, { recursive: true });
    const prefix = prefixed ? "/emporobot" : "";
    if (prefixed) {
      const link = path.join(serveDir, "emporobot");
      if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    }
    const server = await serveStatic(prefixed ? serveDir : path.join(root, "out"));
    const launched = await launchHeadlessChrome("live-shell");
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
      "de/inserat/",
      "en/inserat/",
    ];
    try {
      const raw = session as unknown as { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } };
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
        for (const theme of ["light", "dark"]) {
          for (const route of routes) {
            session.resetPageLog();
            await session.goto(`http://127.0.0.1:${server.port}${prefix}/${route}`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            const measured = await session.evaluate<{ overflow: boolean; headings: number; badge: number }>(
              `(() => ({
                overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                headings: document.querySelectorAll("h1").length,
                badge: document.querySelectorAll(".sample-badge").length
              }))()`,
            );
            const where = `${route} ${viewport.width} ${theme}`;
            expect(measured.overflow, where).toBe(false);
            expect(measured.headings, where).toBe(1);
            if (route === "de/" || route === "en/") expect(measured.badge, where).toBeGreaterThanOrEqual(4);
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
