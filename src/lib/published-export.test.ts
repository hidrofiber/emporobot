import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { applyListingRedirects, listingRedirectRules } from "@/lib/listing-redirects";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";
import { buildStaticExport } from "@/lib/testing/static-export";

const root = process.cwd();
const exportDir = ".next-export-published";
const fixturePath = path.join(root, exportDir, "fixture.json");
const LISTING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SAMPLE = "d1000000-0000-4000-8000-000000000099";
const ORPHAN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SLUG = "nordarm-r6-aaaaaaaa";

const fixture = {
  supabaseUrl: "https://example.supabase.co",
  sellers: [
    {
      user_id: "11111111-1111-4111-8111-111111111111",
      display_name: "Ada",
      account_type: "dealer",
      company_name: "Ada Robotics",
      vat_id: "DE123",
      country_code: "DE",
      city: "Bonn",
    },
  ],
  listings: [
    {
      id: LISTING,
      seller_id: "11111111-1111-4111-8111-111111111111",
      title: "Nordarm R6",
      description: "Sechs Achsen, öffentlich beschrieben.",
      manufacturer: "Nordarm",
      model: "R6",
      offer_type: "used",
      condition_code: "good_used",
      price_amount_minor: 2_850_000,
      price_currency: "EUR",
      price_on_request: false,
      negotiable: false,
      vat_mode: "private_no_vat",
      location_country: "DE",
      location_city: "Stuttgart",
      created_at: "2026-06-02T00:00:00.000Z",
      payload: "8 kg",
      reach_runtime: "900 mm",
      year: 2022,
      operating_hours: 100,
      defects_disclosure: "keine",
      categories: { slug: "industrial" },
      listing_images: [],
      seller_email: "geheim@example.com",
    },
    {
      id: SAMPLE,
      seller_id: "11111111-1111-4111-8111-111111111111",
      title: "Beispielrobot",
      description: "Darf nicht als echte Seite entstehen.",
      offer_type: "used",
      condition_code: "good_used",
      price_amount_minor: 100,
      price_currency: "EUR",
      location_country: "DE",
      location_city: "Bonn",
      created_at: "2026-06-02T00:00:00.000Z",
      categories: { slug: "industrial" },
      listing_images: [],
    },
    {
      id: ORPHAN,
      seller_id: "99999999-9999-4999-8999-999999999999",
      title: "Ohne Verkäufer",
      description: "Darf nicht erscheinen.",
      offer_type: "used",
      condition_code: "good_used",
      price_amount_minor: 100,
      price_currency: "EUR",
      location_country: "DE",
      location_city: "Bonn",
      created_at: "2026-06-02T00:00:00.000Z",
      categories: { slug: "industrial" },
      listing_images: [],
    },
  ],
};

test(
  "a build with mocked published listings emits pages, meta, sitemap entries and redirects",
  async () => {
    await rm(path.join(root, exportDir), { recursive: true, force: true });
    await mkdir(path.join(root, exportDir), { recursive: true });
    await writeFile(fixturePath, JSON.stringify(fixture));
    await buildStaticExport(exportDir, {
      EMPOROBOT_LISTING_FIXTURE: "1",
      EMPOROBOT_PUBLISHED_LISTINGS_FILE: fixturePath,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test",
      NEXT_PUBLIC_SITE_URL: "https://emporobot.com",
      NEXT_PUBLIC_ANALYTICS_ENABLED: "",
      NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "",
    });

    const manifest = JSON.parse(
      await readFile(path.join(root, "node_modules/.cache/emporobot-published-listings.json"), "utf8"),
    ) as { id: string; slug: string }[];
    expect(manifest).toEqual([{ id: LISTING, slug: SLUG }]);

    const page = await readFile(path.join(root, exportDir, "de/angebot", SLUG, "index.html"), "utf8");
    const head = page.toLowerCase();
    expect(page).toContain("Nordarm R6");
    expect(page).toContain("Sechs Achsen, öffentlich beschrieben.");
    expect(page).toContain("Ada Robotics");
    expect(page).toContain(`https://emporobot.com/de/angebot/${SLUG}/`);
    expect(page).toContain(`https://emporobot.com/en/angebot/${SLUG}/`);
    expect(head).toContain("og:title");
    expect(head).toContain("og:description");
    expect(head).toContain("og:url");
    expect(head).not.toContain("noindex");
    expect(page).not.toContain("Beispielinserat – nicht kaufbar");
    expect(page).not.toContain("demo-bar");
    expect(page).not.toContain("· Beispieldaten");
    expect(page).not.toContain("geheim@example.com");
    expect(page).not.toContain(ORPHAN);
    expect(existsSync(path.join(root, exportDir, "de/angebot", SAMPLE))).toBe(false);
    expect(existsSync(path.join(root, exportDir, "de/angebot", ORPHAN))).toBe(false);

    const english = await readFile(path.join(root, exportDir, "en/angebot", SLUG, "index.html"), "utf8");
    expect(english).toContain(`https://emporobot.com/en/angebot/${SLUG}/`);
    expect(english.toLowerCase()).not.toContain("noindex");

    const sample = await readFile(
      path.join(root, exportDir, "de/angebot/d1000000-0000-4000-8000-000000000002/index.html"),
      "utf8",
    );
    expect(sample.toLowerCase()).toContain("noindex, follow");

    const sitemap = await readFile(path.join(root, exportDir, "sitemap.xml"), "utf8");
    expect(sitemap).toContain(`https://emporobot.com/de/angebot/${SLUG}/`);
    expect(sitemap).toContain(`https://emporobot.com/en/angebot/${SLUG}/`);
    expect(sitemap).not.toContain(`/angebot/${LISTING}`);
    expect(sitemap).not.toContain(`/angebot/${SAMPLE}`);
    expect(sitemap).not.toContain("d1000000-0000-4000-8000");

    const shell = await readFile(path.join(root, exportDir, "de/angebot/index.html"), "utf8");
    expect(shell.toLowerCase()).toContain("noindex");
    expect(shell).toContain("listing-canonical-redirect");
    expect(shell).toContain(SLUG);
    expect(shell).toContain(LISTING);

    const htaccess = applyListingRedirects(
      readFileSync(path.join(root, "deploy/ionos/.htaccess"), "utf8"),
      listingRedirectRules(manifest),
    );
    expect(htaccess).toContain(`RewriteRule ^(de|en)/angebot/${LISTING}/?$ /$1/angebot/${SLUG}/ [R=301,L,QSD]`);
    expect(htaccess.indexOf(SLUG)).toBeLessThan(htaccess.indexOf("RewriteRule ^(de|en)/angebot/[^/]+/?$"));

    const chrome = [
      "/opt/google/chrome/chrome",
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
    ].some((file) => existsSync(file));
    const axeSource = existsSync(path.join(root, "node_modules/axe-core/axe.min.js"))
      ? readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8")
      : "";
    expect(chrome, "layout check needs Chrome").toBe(true);
    expect(axeSource.length, "layout check needs axe").toBeGreaterThan(0);
    const server = await serveStatic(path.join(root, exportDir));
    const launched = await launchHeadlessChrome("published-listing");
    expect(launched.ok, launched.ok ? "" : launched.reason).toBe(true);
    if (!launched.ok) return;
    const session = launched.session;
    try {
      await session.install(axeSource);
      for (const viewport of [
        { width: 390, height: 844 },
        { width: 1280, height: 800 },
      ]) {
        await session.setViewport(viewport.width, viewport.height);
        for (const theme of ["light", "dark"] as const) {
          session.resetPageLog();
          await session.goto(`http://127.0.0.1:${server.port}/de/angebot/${SLUG}/`);
          await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
          const measured = await session.evaluate<{
            overflow: boolean;
            title: string;
            banner: boolean;
            hues: number[];
          }>(`(() => {
            const html = document.documentElement;
            const hueOf = (color) => {
              const match = String(color).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
              if (!match) return null;
              const channels = [Number(match[1]), Number(match[2]), Number(match[3])].map((value) => value / 255);
              const max = Math.max(...channels);
              const min = Math.min(...channels);
              if (max - min < 0.12) return null;
              const [r, g, b] = channels;
              let hue = 0;
              if (max === r) hue = ((g - b) / (max - min)) % 6;
              else if (max === g) hue = (b - r) / (max - min) + 2;
              else hue = (r - g) / (max - min) + 4;
              hue *= 60;
              if (hue < 0) hue += 360;
              return hue;
            };
            const hues = [];
            for (const node of document.querySelectorAll("main, main *")) {
              const style = getComputedStyle(node);
              for (const color of [style.color, style.backgroundColor, style.borderTopColor, style.borderInlineStartColor, style.outlineColor]) {
                const hue = hueOf(color);
                if (hue != null && hue >= 170 && hue <= 300) hues.push(Math.round(hue));
              }
            }
            return {
              overflow: html.scrollWidth > html.clientWidth + 1,
              title: document.querySelector("h1") ? document.querySelector("h1").textContent : "",
              banner: Boolean(document.querySelector("[data-sample-sale-banner]")),
              hues,
            };
          })()`);
          const where = `${viewport.width} ${theme}`;
          expect(measured.overflow, where).toBe(false);
          expect(measured.title, where).toBe("Nordarm R6");
          expect(measured.banner, where).toBe(false);
          expect(measured.hues, where).toEqual([]);
          expect(session.exceptions, where).toEqual([]);
          const violations = await session.evaluate<string[]>(
            `axe.run(document, { resultTypes: ["violations"] }).then((result) => result.violations.map((item) => item.id + ": " + item.nodes.slice(0, 2).map((node) => node.html.slice(0, 140)).join(" || ")))`,
          );
          expect(violations, where).toEqual([]);
        }
      }
    } finally {
      await session.close();
      await server.close();
    }
  },
  240_000,
);
