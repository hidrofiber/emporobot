import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const listing = "d1000000-0000-4000-8000-000000000002";
const pageFile = path.join(root, `out/de/angebot/${listing}/index.html`);
const built = existsSync(pageFile);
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

type Box = { group: string; index: number; w: number; h: number; label: string };

test("the category bar reserves 4px of inline scroll padding for the focus ring", () => {
  const css = readFileSync(path.join(root, "src/app/globals.css"), "utf8");
  const start = css.indexOf(".catnav {");
  const rule = css.slice(start, css.indexOf(".catnav a {", start));
  expect(rule).toContain("scroll-padding-inline: 4px");
});

test.skipIf(!built || !chrome)(
  "tabbing through the category bar keeps each focused link and its ring inside",
  async () => {
    const prefixed = readFileSync(pageFile, "utf8").includes("/emporobot/_next");
    const serveDir = path.join("/tmp", "emporobot-touch-tab");
    mkdirSync(serveDir, { recursive: true });
    const prefix = prefixed ? "/emporobot" : "";
    if (prefixed) {
      const link = path.join(serveDir, "emporobot");
      if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    }
    const server = await serveStatic(prefixed ? serveDir : path.join(root, "out"));
    const launched = await launchHeadlessChrome("touch-tab");
    expect(launched.ok, launched.ok ? "" : launched.reason).toBe(true);
    if (!launched.ok) return;
    const session = launched.session;
    try {
      await session.setViewport(390, 844);
      await session.goto(`http://127.0.0.1:${server.port}${prefix}/de/`);
      await session.evaluate(`document.documentElement.style.scrollBehavior = "auto"`);
      const total = await session.evaluate<number>(`document.querySelectorAll(".catnav a").length`);
      expect(total).toBeGreaterThan(3);
      const seen: string[] = [];
      for (let step = 0; step < 40 && seen.length < total; step += 1) {
        await session.pressTab();
        await session.evaluate(`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
        const focused = await session.evaluate<{
          inNav: boolean;
          label: string;
          last: boolean;
          left: number;
          right: number;
          top: number;
          bottom: number;
        }>(`(() => {
          const nav = document.querySelector(".catnav");
          const active = document.activeElement;
          const links = [...nav.querySelectorAll("a")];
          if (!(active instanceof HTMLElement) || !nav.contains(active) || active.tagName !== "A") {
            return { inNav: false, label: "", last: false, left: 0, right: 0, top: 0, bottom: 0 };
          }
          const host = nav.getBoundingClientRect();
          const box = active.getBoundingClientRect();
          return {
            inNav: true,
            label: (active.textContent || "").trim(),
            last: active === links[links.length - 1],
            left: box.left - 4 - host.left,
            right: host.right - (box.right + 4),
            top: box.top - 4 - host.top,
            bottom: host.bottom - (box.bottom + 4),
          };
        })()`);
        if (!focused.inNav) continue;
        const where = `tab ${focused.label}`;
        expect(focused.left, where).toBeGreaterThanOrEqual(-0.5);
        expect(focused.right, where).toBeGreaterThanOrEqual(-0.5);
        expect(focused.top, where).toBeGreaterThanOrEqual(-0.5);
        expect(focused.bottom, where).toBeGreaterThanOrEqual(-0.5);
        if (!seen.includes(focused.label)) seen.push(focused.label);
        if (focused.last) break;
      }
      expect(seen.length).toBe(total);
    } finally {
      await session.close();
      await server.close();
    }
  },
  120_000,
);

test.skipIf(!built || !chrome || !axeSource)(
  "listing touch targets are at least 44px and do not overlap",
  async () => {
    const prefixed = readFileSync(pageFile, "utf8").includes("/emporobot/_next");
    const serveDir = path.join("/tmp", "emporobot-touch-targets");
    mkdirSync(serveDir, { recursive: true });
    const prefix = prefixed ? "/emporobot" : "";
    if (prefixed) {
      const link = path.join(serveDir, "emporobot");
      if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    }
    const server = await serveStatic(prefixed ? serveDir : path.join(root, "out"));
    const launched = await launchHeadlessChrome("touch-targets");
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
        for (const locale of ["de", "en"] as const) {
          for (const theme of ["light", "dark"] as const) {
            session.resetPageLog();
            const route = `${prefix}/${locale}/angebot/${listing}/`;
            await session.goto(`http://127.0.0.1:${server.port}${route}`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            await session.evaluate(`document.fonts ? document.fonts.ready : Promise.resolve()`);
            const measured = await session.evaluate<{
              overflow: boolean;
              scrollWidth: number;
              clientWidth: number;
              items: Box[];
              overlaps: string[];
              disabled: { w: number; h: number };
              ring: string[];
              clamp: string;
              focused: { label: string; left: number; right: number; top: number; bottom: number };
            }>(`(async () => {
              const visible = (node) => {
                const style = getComputedStyle(node);
                if (style.display === "none" || style.visibility === "hidden") return false;
                const box = node.getBoundingClientRect();
                return box.width >= 1 && box.height >= 1;
              };
              const groups = {
                nav: [...document.querySelectorAll(".catnav a")],
                search: [...document.querySelectorAll("header .search-go")],
                theme: [...document.querySelectorAll(".theme-pop > .icon-btn")],
                menu: [...document.querySelectorAll(".icon-btn.menu")],
                save: [...document.querySelectorAll(".similar .save, .price-actions .save-text")],
                sell: [...document.querySelectorAll("header a.btn-solid.sell")],
                select: [...document.querySelectorAll("header .search-cat select")],
                cta: [...document.querySelectorAll(".price-actions > a.btn, .price-actions > button.btn:disabled, .buy-enquiry > .btn")],
                similar: [...document.querySelectorAll(".similar .card-title a")],
              };
              const items = [];
              for (const [group, nodes] of Object.entries(groups)) {
                nodes.forEach((node, index) => {
                  if (!visible(node)) return;
                  const box = node.getBoundingClientRect();
                  items.push({
                    group,
                    index,
                    x: box.left,
                    y: box.top,
                    r: box.right,
                    b: box.bottom,
                    w: box.width,
                    h: box.height,
                    label: (node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 48),
                  });
                });
              }
              const overlaps = [];
              for (let i = 0; i < items.length; i += 1) {
                for (let j = i + 1; j < items.length; j += 1) {
                  const a = items[i];
                  const b = items[j];
                  const x = Math.min(a.r, b.r) - Math.max(a.x, b.x);
                  const y = Math.min(a.b, b.b) - Math.max(a.y, b.y);
                  if (x > 0.5 && y > 0.5) overlaps.push(a.group + "#" + a.index + " × " + b.group + "#" + b.index);
                }
              }
              const host = document.querySelector(".price-box");
              const probe = document.createElement("button");
              probe.type = "button";
              probe.className = "btn btn-primary shape-ctrl";
              probe.disabled = true;
              probe.textContent = "Noch nicht verfügbar";
              host.appendChild(probe);
              const disabledBox = probe.getBoundingClientRect();
              probe.remove();
              const nav = document.querySelector(".catnav");
              nav.style.scrollBehavior = "auto";
              const links = [...nav.querySelectorAll("a")];
              const ring = [];
              for (const [index, link] of links.entries()) {
                link.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
                const host = nav.getBoundingClientRect();
                const box = link.getBoundingClientRect();
                const tight = [];
                if (box.top - 4 < host.top - 0.5) tight.push("oben");
                if (box.bottom + 4 > host.bottom + 0.5) tight.push("unten");
                if (box.left - 4 < host.left - 0.5) tight.push("links");
                if (box.right + 4 > host.right + 0.5) tight.push("rechts");
                if (tight.length) ring.push(index + " " + (link.textContent || "").trim().slice(0, 24) + " " + tight.join("+"));
              }
              const title = document.querySelector(".similar .card-title a");
              const html = document.documentElement;
              nav.scrollTo({ left: 0, behavior: "instant" });
              const last = links[links.length - 1];
              last.focus();
              await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              const focusedHost = nav.getBoundingClientRect();
              const focusedBox = last.getBoundingClientRect();
              const focused = {
                label: (last.textContent || "").trim(),
                left: focusedBox.left - 4 - focusedHost.left,
                right: focusedHost.right - (focusedBox.right + 4),
                top: focusedBox.top - 4 - focusedHost.top,
                bottom: focusedHost.bottom - (focusedBox.bottom + 4),
              };
              return {
                overflow: html.scrollWidth > html.clientWidth + 1,
                scrollWidth: html.scrollWidth,
                clientWidth: html.clientWidth,
                items: items.map(({ group, index, w, h, label }) => ({ group, index, w, h, label })),
                overlaps,
                disabled: { w: disabledBox.width, h: disabledBox.height },
                ring,
                clamp: title ? getComputedStyle(title).webkitLineClamp : "",
                focused,
              };
            })()`);
            const where = `${locale} ${viewport.width} ${theme}`;
            expect(measured.overflow, `${where} ${measured.scrollWidth}/${measured.clientWidth}`).toBe(false);
            expect(measured.overlaps, where).toEqual([]);
            expect(session.exceptions, where).toEqual([]);
            const of = (group: string) => measured.items.filter((item) => item.group === group);
            const atLeast44 = (group: string) => {
              const rows = of(group);
              expect(rows.length, `${where} ${group}`).toBeGreaterThan(0);
              for (const row of rows) {
                expect(row.w, `${where} ${group} ${row.label} width`).toBeGreaterThanOrEqual(44);
                expect(row.h, `${where} ${group} ${row.label} height`).toBeGreaterThanOrEqual(44);
              }
            };
            atLeast44("nav");
            atLeast44("search");
            atLeast44("theme");
            atLeast44("menu");
            atLeast44("save");
            atLeast44("cta");
            atLeast44("similar");
            if (viewport.width >= 1024) atLeast44("sell");
            else expect(of("sell"), where).toEqual([]);
            expect(measured.ring, where).toEqual([]);
            expect(measured.focused.left, `${where} ${measured.focused.label} ring left`).toBeGreaterThanOrEqual(-0.5);
            expect(measured.focused.right, `${where} ${measured.focused.label} ring right`).toBeGreaterThanOrEqual(-0.5);
            expect(measured.focused.top, `${where} ${measured.focused.label} ring top`).toBeGreaterThanOrEqual(-0.5);
            expect(measured.focused.bottom, `${where} ${measured.focused.label} ring bottom`).toBeGreaterThanOrEqual(-0.5);
            expect(measured.clamp, where).toBe("2");
            if (viewport.width >= 1152) atLeast44("select");
            else expect(of("select"), where).toEqual([]);
            expect(measured.disabled.w, `${where} disabled cta width`).toBeGreaterThanOrEqual(44);
            expect(measured.disabled.h, `${where} disabled cta height`).toBeGreaterThanOrEqual(44);
            const violations = await session.evaluate<string[]>(
              `axe.run(document, { resultTypes: ["violations"] }).then((result) => result.violations.map((item) => item.id + ": " + item.nodes.slice(0, 2).map((node) => node.html.slice(0, 140)).join(" || ")))`,
            );
            expect(violations, where).toEqual([]);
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
