import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { EnquiryInboxView } from "@/components/enquiry-inbox";
import { PurchaseEnquiryFields } from "@/components/purchase-enquiry";
import { ReportDialog } from "@/components/report-listing";
import type { InboxItem } from "@/lib/enquiries/inbox";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const konto = path.join(root, "out/de/konto/anfragen/index.html");
const built = existsSync(konto) && readFileSync(konto, "utf8").includes("/emporobot/_next");

const listingId = "44444444-4444-4444-8444-444444444444";

function item(direction: InboxItem["direction"]): InboxItem {
  return {
    id: direction === "incoming" ? "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" : "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    listingId,
    listingTitle: "Gebrauchter Sechsachser mit sehr langem Titel für die schmale Spalte",
    direction,
    buyerName: "Bea Beispiel",
    contactEmail: direction === "incoming" ? "bea.beispiel.mit.langem.namen@example.com" : null,
    message: "Ist die Maschine noch verfügbar? Wir können sie in der kommenden Woche abholen.",
    status: "open",
    createdAt: "2026-12-01T10:00:00.000Z",
  };
}

function markup(locale: "de" | "en", part: "form" | "dialog" | "incoming" | "outgoing") {
  if (part === "form") {
    return renderToStaticMarkup(
      createElement(PurchaseEnquiryFields, {
        locale,
        name: "",
        email: "keine",
        message: "",
        ack: false,
        issues: { name: "missing", email: "invalid", message: "missing", ack: "missing" },
      }),
    );
  }
  if (part === "dialog") {
    return renderToStaticMarkup(
      createElement(ReportDialog, {
        locale,
        listingId,
        signedIn: true,
        initialName: "Bea Beispiel",
        initialEmail: "bea@example.com",
        signInHref: "/de/anmelden/",
        onClose: () => undefined,
      }),
    );
  }
  return renderToStaticMarkup(
    createElement(EnquiryInboxView, {
      locale,
      tab: part,
      incoming: [item("incoming")],
      outgoing: [item("outgoing")],
    }),
  );
}

test.skipIf(!built)(
  "enquiry form, report dialog and inbox stay inside the viewport",
  async () => {
    const serve = path.join("/tmp", "emporobot-m4-serve");
    mkdirSync(serve, { recursive: true });
    const link = path.join(serve, "emporobot");
    if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    const server = await serveStatic(serve);
    const launched = await launchHeadlessChrome("m4-layout");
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
        for (const locale of [
          { code: "de" as const, off: "Noch nicht verfügbar" },
          { code: "en" as const, off: "Not available yet" },
        ]) {
          for (const theme of ["light", "dark"]) {
            session.resetPageLog();
            await session.goto(`http://127.0.0.1:${server.port}/emporobot/${locale.code}/konto/anfragen/`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            const off = await session.evaluate<{ overflow: boolean; text: string; opacity: string; color: string; expected: string; inputs: number; header: number }>(
              `(() => {
                const probe = document.createElement("span");
                probe.style.color = "var(--color-text-tertiary)";
                document.body.appendChild(probe);
                const expected = getComputedStyle(probe).color;
                probe.remove();
                const note = document.querySelector("main .off-note");
                const style = note ? getComputedStyle(note) : null;
                const header = document.querySelector(".hdr-row");
                return {
                  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                  text: note ? note.textContent.trim() : "",
                  opacity: style ? style.opacity : "",
                  color: style ? style.color : "",
                  expected,
                  inputs: document.querySelectorAll("main input, main textarea, main select").length,
                  header: header ? Math.round(header.getBoundingClientRect().height) : 0
                };
              })()`,
            );
            const where = `${locale.code} anfragen ${viewport.width} ${theme}`;
            expect(off.overflow, where).toBe(false);
            expect(off.text, where).toBe(locale.off);
            expect(off.opacity, where).toBe("1");
            expect(off.color, where).toBe(off.expected);
            expect(off.inputs, where).toBe(0);
            expect(off.header, where).toBeGreaterThan(0);
            if (viewport.width === 1280) expect(off.header, where).toBeLessThanOrEqual(68);

            await session.goto(`http://127.0.0.1:${server.port}/emporobot/${locale.code}/angebot/?slug=${listingId}`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            const pieces = {
              form: markup(locale.code, "form"),
              dialog: markup(locale.code, "dialog"),
              incoming: markup(locale.code, "incoming"),
              outgoing: markup(locale.code, "outgoing"),
              link: `<button type="button" class="report-link">${locale.code === "de" ? "Inserat melden" : "Report listing"}</button>`,
            };
            const measured = await session.evaluate<{ overflow: boolean; hits: string[]; link: number; header: number }>(
              `(() => {
                const main = document.querySelector("main") || document.body;
                const hits = [];
                let linkHeight = 0;
                const place = (html) => {
                  const host = document.createElement("div");
                  host.innerHTML = html;
                  main.appendChild(host);
                  const box = (node) => node.getBoundingClientRect();
                  const seen = new Set();
                  const nodes = [...host.querySelectorAll("label, input, textarea, select, button, .ferr, .checkline span, .report-link")].filter((node) => {
                    if (seen.has(node)) return false;
                    seen.add(node);
                    return true;
                  }).map((node) => ({
                    kind: (node.getAttribute("name") || node.className || node.tagName) + ":" + (node.textContent || "").trim().slice(0, 24),
                    rect: box(node)
                  })).filter((node) => node.rect.width > 1 && node.rect.height > 1);
                  for (let i = 0; i < nodes.length; i += 1) {
                    for (let j = i + 1; j < nodes.length; j += 1) {
                      const a = nodes[i];
                      const b = nodes[j];
                      const overlap = a.rect.left < b.rect.right - 1 && a.rect.right > b.rect.left + 1 && a.rect.top < b.rect.bottom - 1 && a.rect.bottom > b.rect.top + 1;
                      const nested = a.rect.top <= b.rect.top + 1 && a.rect.bottom >= b.rect.bottom - 1 && a.rect.left <= b.rect.left + 1 && a.rect.right >= b.rect.right - 1;
                      const reverse = b.rect.top <= a.rect.top + 1 && b.rect.bottom >= a.rect.bottom - 1 && b.rect.left <= a.rect.left + 1 && b.rect.right >= a.rect.right - 1;
                      if (overlap && !nested && !reverse) hits.push(a.kind + " | " + b.kind);
                    }
                  }
                  const link = host.querySelector(".report-link");
                  if (link) linkHeight = Math.round(link.getBoundingClientRect().height);
                  const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
                  host.remove();
                  return overflow;
                };
                const formOverflow = place(${JSON.stringify(pieces.form + pieces.link)});
                const dialogOverflow = place(${JSON.stringify(pieces.dialog)});
                const header = document.querySelector(".hdr-row");
                return {
                  overflow: formOverflow || dialogOverflow,
                  hits,
                  link: linkHeight,
                  header: header ? Math.round(header.getBoundingClientRect().height) : 0
                };
              })()`,
            );
            const live = `${locale.code} angebot ${viewport.width} ${theme}`;
            expect(measured.overflow, live).toBe(false);
            expect(measured.hits, live).toEqual([]);
            expect(measured.link, live).toBeGreaterThanOrEqual(viewport.mobile ? 44 : 24);
            if (viewport.width === 1280) expect(measured.header, live).toBeLessThanOrEqual(68);

            await session.goto(`http://127.0.0.1:${server.port}/emporobot/${locale.code}/konto/anfragen/`);
            await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
            const inbox = await session.evaluate<{ overflow: boolean; hits: string[] }>(
              `(() => {
                const main = document.querySelector("main") || document.body;
                const host = document.createElement("div");
                host.id = "m4-inbox";
                host.innerHTML = ${JSON.stringify(pieces.incoming + pieces.outgoing)};
                main.appendChild(host);
                const box = (node) => node.getBoundingClientRect();
                const seen = new Set();
                const nodes = [...host.querySelectorAll("a, button, select, label, h2, h3, p, time")].filter((node) => {
                  if (seen.has(node)) return false;
                  seen.add(node);
                  return true;
                }).map((node) => ({
                  kind: node.tagName + ":" + (node.textContent || "").trim().slice(0, 24),
                  rect: box(node)
                })).filter((node) => node.rect.width > 1 && node.rect.height > 1);
                const hits = [];
                for (let i = 0; i < nodes.length; i += 1) {
                  for (let j = i + 1; j < nodes.length; j += 1) {
                    const a = nodes[i];
                    const b = nodes[j];
                    const overlap = a.rect.left < b.rect.right - 1 && a.rect.right > b.rect.left + 1 && a.rect.top < b.rect.bottom - 1 && a.rect.bottom > b.rect.top + 1;
                    const nested = (a.rect.top <= b.rect.top + 1 && a.rect.bottom >= b.rect.bottom - 1 && a.rect.left <= b.rect.left + 1 && a.rect.right >= b.rect.right - 1) || (b.rect.top <= a.rect.top + 1 && b.rect.bottom >= a.rect.bottom - 1 && b.rect.left <= a.rect.left + 1 && b.rect.right >= a.rect.right - 1);
                    if (overlap && !nested) hits.push(a.kind + " | " + b.kind);
                  }
                }
                const result = {
                  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                  hits
                };
                host.remove();
                return result;
              })()`,
            );
            const box = `${locale.code} inbox ${viewport.width} ${theme}`;
            expect(inbox.overflow, box).toBe(false);
            expect(inbox.hits, box).toEqual([]);
            expect(session.exceptions, box).toEqual([]);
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
