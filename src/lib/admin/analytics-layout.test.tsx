import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { VisitorsSuite, type SuiteTab } from "@/components/admin/visitors-suite";
import { buildAnalyticsSuite } from "@/lib/admin/analytics-suite";
import { adminCopy } from "@/lib/admin/copy";
import { presetRange } from "@/lib/admin/dates";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const today = "2026-12-04";
const noop = () => undefined;

function model(span: "7" | "30" = "7") {
  const range = presetRange(span, today);
  return buildAnalyticsSuite({
    rows: [
      { day: today, dimension: "total", value: "all", pageviews: 120, visitors: 48 },
      { day: "2026-12-03", dimension: "total", value: "all", pageviews: 80, visitors: 30 },
      { day: "2026-11-27", dimension: "total", value: "all", pageviews: 70, visitors: 28 },
      { day: today, dimension: "path", value: "/de/", pageviews: 40, visitors: 20 },
      { day: today, dimension: "path", value: "/de/angebot/kuka-kr-agilus/", pageviews: 18, visitors: 9 },
      { day: today, dimension: "country", value: "DE", pageviews: 60, visitors: 24 },
      { day: today, dimension: "referrer_host", value: "(direct)", pageviews: 30, visitors: 14 },
      { day: today, dimension: "utm_combo", value: "newsletter\u001femail\u001fspring", pageviews: 22, visitors: 11 },
      { day: today, dimension: "utm_source", value: "newsletter", pageviews: 22, visitors: 11 },
      { day: today, dimension: "device", value: "mobile", pageviews: 50, visitors: 20 },
      { day: today, dimension: "locale", value: "de", pageviews: 90, visitors: 36 },
      { day: today, dimension: "path", value: "/de/kategorie/industrial/", pageviews: 16, visitors: 8 },
    ],
    funnels: [
      { day: today, funnel: "waitlist", step: "waitlist_view", visitors: 20 },
      { day: today, funnel: "waitlist", step: "waitlist_submit", visitors: 8 },
      { day: today, funnel: "listing", step: "listing_view", visitors: 18 },
      { day: today, funnel: "listing", step: "listing_create_start", visitors: 7 },
      { day: today, funnel: "inquiry", step: "listing_view", visitors: 18 },
      { day: today, funnel: "inquiry", step: "inquiry_submit", visitors: 6 },
    ],
    events: [
      { day: today, event: "pageview", events: 120, visitors: 48, lastTs: "2026-12-04T12:00:00.000Z" },
      { day: "2026-11-27", event: "pageview", events: 70, visitors: 28, lastTs: "2026-11-27T12:00:00.000Z" },
    ],
    searches: [
      { day: today, term: "kuka", searches: 8, visitors: 6, resultSum: 24, measured: 8, zeroSearches: 0 },
      { day: today, term: "xyz", searches: 4, visitors: 3, resultSum: 0, measured: 4, zeroSearches: 4 },
    ],
    paths: [
      { day: today, event: "listing_view", path: "/de/angebot/kuka-kr-agilus/", events: 18, visitors: 9 },
      { day: today, event: "inquiry_submit", path: "/de/angebot/kuka-kr-agilus/", events: 6, visitors: 6 },
    ],
    range,
    preset: span,
    today,
    locale: "de",
    compare: true,
    inquiryAt: Array.from({ length: 8 }, () => "2026-12-04T08:00:00.000Z"),
    titles: { "kuka-kr-agilus": "KUKA KR AGILUS" },
    lastSeen: { pageview: "2026-12-04T12:16:00.000Z" },
  });
}

function page(body: string, theme: "light" | "dark") {
  return `<!DOCTYPE html><html lang="de" data-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/admin.css"></head><body style="margin:0"><div class="admin-app"><div class="shell"><aside class="sidebar"></aside><div><main class="main">${body}</main></div></div></div><script src="/axe.min.js"></script></body></html>`;
}

test("the analytics suite stays inside 390 and 1280 in both themes", async (ctx) => {
  const launch = await launchHeadlessChrome("analytics-layout");
  if (!launch.ok) ctx.skip(launch.reason);
  if (!launch.ok) return;
  const root = path.join(tmpdir(), `analytics-layout-${process.pid}`);
  await mkdir(root, { recursive: true });
  const repo = path.resolve("src/styles");
  const { copyFile } = await import("node:fs/promises");
  await copyFile(path.join(repo, "tokens.css"), path.join(root, "tokens.css"));
  await copyFile(path.join(repo, "admin.css"), path.join(root, "admin.css"));
  await writeFile(path.join(root, "axe.min.js"), readFileSync("node_modules/axe-core/axe.min.js"));
  const suite = model();
  const copy = adminCopy("de");
  const tabs: SuiteTab[] = ["overview", "acquisition", "marketplace", "events"];
  for (const tab of tabs) {
    const html = renderToStaticMarkup(
      <VisitorsSuite
        copy={copy}
        locale="de"
        model={suite}
        preset="7"
        draftFrom=""
        draftTo=""
        rangeError={null}
        live={{ active5: 14, active15: 31, asOf: "2026-12-04T00:16:00.000Z", lastSeen: {} }}
        refreshing={false}
        compare
        initialTab={tab}
        onPreset={noop}
        onDraftFrom={noop}
        onDraftTo={noop}
        onApplyRange={noop}
        onCompare={noop}
        onRefresh={noop}
      />,
    );
    expect(html).toContain(tab === "events" ? "dsa_report_submit" : "Gerade aktiv");
    expect(html).not.toContain("Demnächst");
    expect(html).not.toContain("Coming soon");
    await writeFile(path.join(root, `${tab}.html`), page(html, "light"));
  }
  const month = renderToStaticMarkup(
    <VisitorsSuite
      copy={copy}
      locale="de"
      model={model("30")}
      preset="30"
      draftFrom=""
      draftTo=""
      rangeError={null}
      live={{ active5: 14, active15: 31, asOf: "2026-12-04T00:16:00.000Z", lastSeen: {} }}
      refreshing={false}
      compare
      initialTab="overview"
      onPreset={noop}
      onDraftFrom={noop}
      onDraftTo={noop}
      onApplyRange={noop}
      onCompare={noop}
      onRefresh={noop}
    />,
  );
  await writeFile(path.join(root, "overview-30.html"), page(month, "light"));
  const server = await serveStatic(root);
  const session = launch.session;
  try {
    for (const tab of tabs) {
      for (const width of [390, 1280]) {
        for (const theme of ["light", "dark"] as const) {
          await session.setViewport(width, width === 390 ? 844 : 800);
          await session.goto(`http://127.0.0.1:${server.port}/${tab}.html`);
          const box = await session.evaluate<{ client: number; scroll: number; hue: number; axis: number; overlap: number }>(`
            (() => {
              document.documentElement.dataset.theme = '${theme}';
              const root = document.documentElement;
              const app = document.querySelector('.admin-app');
              app.style.overflow = 'visible';
              const client = root.clientWidth;
              const scroll = Math.max(root.scrollWidth, app.scrollWidth);
              const color = getComputedStyle(document.querySelector('.swatch.visits') || document.querySelector('.live-dot') || document.body).backgroundColor;
              const match = color.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
              let hue = 0;
              if (match) {
                const r = Number(match[1]) / 255, g = Number(match[2]) / 255, b = Number(match[3]) / 255;
                const max = Math.max(r, g, b), min = Math.min(r, g, b);
                if (max !== min) {
                  const d = max - min;
                  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
                  hue = Math.round(((h * 60) + 360) % 360);
                }
              }
              const chart = [...document.querySelectorAll('.chart')].find((node) => node.getBoundingClientRect().width > 0);
              const label = chart?.querySelector('text');
              let axis = 0;
              if (label && chart) {
                const font = Number(label.getAttribute('font-size')) || 0;
                const drawn = chart.getBoundingClientRect().width;
                const units = chart.viewBox.baseVal.width || 1;
                axis = font * (drawn / units);
              }
              const ticks = [...(chart ? chart.querySelectorAll('text.axis-x') : [])].map((node) => {
                const rect = node.getBoundingClientRect();
                return { left: rect.left, right: rect.right };
              }).sort((a, b) => a.left - b.left);
              let overlap = 0;
              for (let index = 1; index < ticks.length; index += 1) {
                if (ticks[index].left < ticks[index - 1].right - 0.5) overlap += 1;
              }
              return { client, scroll, hue, axis, overlap };
            })()
          `);
          expect(box.scroll, `${tab} ${theme} ${width}`).toBeLessThanOrEqual(box.client + 1);
          if (box.hue !== 0) expect(box.hue < 170 || box.hue > 300, `${theme} hue ${box.hue}`).toBe(true);
          if (tab === "overview") {
            expect(box.overlap, `x labels ${width}`).toBe(0);
            if (width === 390) expect(box.axis, "axis label px").toBeGreaterThanOrEqual(10);
          }
          if (tab === "events") {
            const violations = await session.evaluate<string[]>(`axe.run(document, { runOnly: { type: "rule", values: ["color-contrast", "scrollable-region-focusable"] }, resultTypes: ["violations"] }).then((report) => report.violations.map((item) => item.id + " " + item.nodes.map((node) => node.target.join(" ")).join(",")))`);
            expect(violations, `${theme} ${width}`).toEqual([]);
          }
        }
      }
    }
    await session.setViewport(390, 844);
    await session.goto(`http://127.0.0.1:${server.port}/overview-30.html`);
    const monthAxis = await session.evaluate<{ labels: string[]; overlap: number }>(`
      (() => {
        const chart = [...document.querySelectorAll('.chart')].find((node) => node.getBoundingClientRect().width > 0);
        const ticks = [...(chart ? chart.querySelectorAll('text.axis-x') : [])].map((node) => {
          const rect = node.getBoundingClientRect();
          return { left: rect.left, right: rect.right, text: (node.textContent || '').trim() };
        }).sort((a, b) => a.left - b.left);
        let overlap = 0;
        for (let index = 1; index < ticks.length; index += 1) {
          if (ticks[index].left < ticks[index - 1].right - 0.5) overlap += 1;
        }
        return { labels: ticks.map((tick) => tick.text), overlap };
      })()
    `);
    expect(monthAxis.overlap, "30-day x labels at 390").toBe(0);
    expect(monthAxis.labels).toEqual(["5.11.", "13.11.", "21.11.", "4.12."]);
  } finally {
    await server.close();
    await session.close();
  }
});
