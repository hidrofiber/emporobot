import { readFileSync } from "node:fs";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ListingsPanel } from "@/components/admin/listings-panel";
import { PublicReportForm, ReportRateAlert } from "@/components/public-report-form";
import { SellerNotice } from "@/components/seller-notice";
import { opsCopy } from "@/lib/admin/ops-copy";
import type { AdminOps, ReviewRow } from "@/lib/admin/ops";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const review: ReviewRow = {
  id: "r1",
  listingId: "11111111-1111-4111-8111-111111111111",
  title: "Kairo H2 Assist mit langem Titel für die schmale Spalte",
  sellerId: "s1",
  sellerName: "Hanna Handel",
  country: "DE",
  city: "Köln",
  priceAmountMinor: 3850000,
  priceCurrency: "EUR",
  offerType: "used",
  conditionCode: "good_used",
  knownDefects: "Leichte Laufspuren an der Abdeckung.",
  selfDisclosure: true,
  reason: "reported",
  status: "open",
  openedAt: "2026-12-05T10:00:00.000Z",
  decisionReason: null,
};

const ops: AdminOps = {
  signups: [],
  accounts: [],
  reviews: [review],
  reports: [],
  pending: [],
  counts: {
    registrations: 0,
    registrationsPrior: 0,
    activeListings: 1,
    inReview: 1,
    inquiries: 0,
    waitlist: 0,
    waitlistDe: 0,
    waitlistEn: 0,
    openReports: 0,
    overdueReports: 0,
  },
  titles: {},
  inquiryAt: [],
};

function page(body: string, theme: "light" | "dark", extra: string) {
  return `<!DOCTYPE html><html lang="de" data-theme="${theme}" data-contact-ready="true"><head><meta charset="utf-8"><title>Meldung</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/marketplace.css"><link rel="stylesheet" href="/mockup.css"><link rel="stylesheet" href="/account.css"><link rel="stylesheet" href="/admin.css"></head><body style="margin:0"><main id="inhalt" class="wrap ${extra}">${body}</main><script src="/axe.min.js"></script></body></html>`;
}

test("DSA surfaces stay inside 390 and 1280 in both themes", async (ctx) => {
  const launch = await launchHeadlessChrome("dsa-layout");
  if (!launch.ok) ctx.skip(launch.reason);
  if (!launch.ok) return;
  const root = path.join(tmpdir(), `dsa-layout-${process.pid}`);
  await mkdir(root, { recursive: true });
  const styles = path.resolve("src/styles");
  for (const file of ["tokens.css", "marketplace.css", "mockup.css", "account.css", "admin.css"]) {
    await copyFile(path.join(styles, file), path.join(root, file));
  }
  await writeFile(path.join(root, "axe.min.js"), readFileSync("node_modules/axe-core/axe.min.js"));
  const copy = opsCopy("de");
  const report = renderToStaticMarkup(
    <>
      <PublicReportForm locale="de" onSubject={() => undefined} />
      <div className="form-card contact-card">
        <ReportRateAlert locale="de" />
      </div>
    </>,
  );
  const notice = renderToStaticMarkup(
    <SellerNotice
      locale="de"
      notice={{
        legalName: "Hanna Handel e.K.",
        legalForm: "e.K.",
        street: "Kai 2",
        postalCode: "50667",
        city: "Köln",
        countryCode: "DE",
        email: "hanna.handel.mit.sehr.langem.namen@example.com",
        phone: "",
        registerName: "Amtsgericht Köln",
        registerNumber: "HRA 12345",
        vatId: "DE123456789",
        manufacturerName: "Fernwerk",
        manufacturerAddress: "1 Long Road, Kyoto",
        manufacturerContact: "https://fernwerk.example/contact",
        manufacturerInEu: false,
        euResponsibleName: "EU Stelle",
        euResponsibleAddress: "Domstraße 1, Köln",
        euResponsibleContact: "eu@example.com",
        productIdentifier: "Serie 9 / Charge 2026-A",
        safetyWarnings: "Nicht ohne Schutzzaun und Betriebsanleitung betreiben.",
        weeeRegistration: "",
        lucidNumber: "",
      }}
    />,
  );
  const safety = `<div class="wiz"><fieldset class="safety-fields"><legend>Produktsicherheit</legend><p class="note">Die Händlerangaben im Profil sind noch unvollständig. <a href="/konto/daten/">Profil öffnen</a></p><div class="field"><label class="flabel" for="maker">Herstellername</label><input id="maker" class="input shape-ctrl" value=""><p class="ferr">Bitte den Hersteller eintragen.</p></div><div class="field"><label class="flabel" for="addr">Anschrift des Herstellers</label><textarea id="addr" class="input textarea shape-ctrl"></textarea></div><label class="checkline"><input type="checkbox"><span>Der Hersteller ist in der EU niedergelassen.</span></label><div class="field"><label class="flabel" for="warn">Warn- und Sicherheitshinweise</label><textarea id="warn" class="input textarea shape-ctrl">Nicht ohne Schutzzaun und Betriebsanleitung betreiben.</textarea></div></fieldset></div>`;
  const decision = renderToStaticMarkup(
    <div className="admin-app">
      <ListingsPanel copy={copy} locale="de" ops={ops} busy={false} notice={null} onRun={async () => null} />
    </div>,
  );
  const profile = renderToStaticMarkup(
    <form className="form-card shape-card profile-form account-form">
      <div className="field">
        <label className="flabel" htmlFor="company">Firma oder voller Name</label>
        <input id="company" className="input shape-ctrl" name="company_name" defaultValue="Hanna Handel" />
      </div>
      <div className="field">
        <label className="flabel" htmlFor="legal-form">Rechtsform</label>
        <input id="legal-form" className="input shape-ctrl" defaultValue="e.K." />
      </div>
      <div className="field">
        <label className="flabel" htmlFor="street">Straße und Hausnummer</label>
        <input id="street" className="input shape-ctrl" defaultValue="Kai 2" />
      </div>
      <div className="grid-2">
        <div className="field">
          <label className="flabel" htmlFor="postal">Postleitzahl</label>
          <input id="postal" className="input shape-ctrl" defaultValue="50667" />
        </div>
        <div className="field">
          <label className="flabel" htmlFor="city">Ort</label>
          <input id="city" className="input shape-ctrl" defaultValue="Köln" />
        </div>
      </div>
      <label className="checkline">
        <input type="checkbox" defaultChecked />
        <span>Ich biete nur Waren an, die dem geltenden Recht entsprechen.</span>
      </label>
      <button className="btn btn-primary shape-ctrl" type="button">Speichern</button>
    </form>,
  );
  await writeFile(path.join(root, "report.html"), page(report, "light", "konto"));
  await writeFile(path.join(root, "notice.html"), page(notice, "light", ""));
  await writeFile(path.join(root, "safety.html"), page(safety, "light", "wiz"));
  await writeFile(path.join(root, "decision.html"), page(decision, "light", ""));
  await writeFile(path.join(root, "profile.html"), page(`<div class="konto">${profile}</div>`, "light", "konto"));
  const server = await serveStatic(root);
  const session = launch.session;
  try {
    for (const file of ["report", "notice", "safety", "decision", "profile"]) {
      for (const theme of ["light", "dark"] as const) {
        for (const width of [390, 1280]) {
          await session.setViewport(width, width === 390 ? 844 : 800);
          await session.goto(`http://127.0.0.1:${server.port}/${file}.html`);
          await session.evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
          const box = await session.evaluate<{ client: number; scroll: number }>(`(() => {
            const root = document.documentElement;
            return { client: root.clientWidth, scroll: root.scrollWidth };
          })()`);
          expect(box.scroll, `${file} ${theme} ${width}`).toBeLessThanOrEqual(box.client + 1);
          if (file === "notice") {
            const stack = await session.evaluate<{ align: string; width: number; mailHeight: number; pad: number; underline: boolean }>(`(() => {
              const value = document.querySelector(".seller-notice dd");
              const link = document.querySelector(".seller-notice a[href^='mailto:']");
              const box = value ? value.getBoundingClientRect() : { width: 0 };
              const style = link ? getComputedStyle(link) : null;
              return {
                align: value ? getComputedStyle(value).textAlign : "",
                width: box.width,
                mailHeight: link ? link.getBoundingClientRect().height : 0,
                pad: style ? Number.parseFloat(style.paddingTop) : 0,
                underline: style ? style.textDecorationLine.includes("underline") : false,
              };
            })()`);
            expect(stack.align, `${file} ${theme} ${width}`).toBe(width === 390 ? "left" : "right");
            expect(stack.underline, `${file} ${theme} ${width}`).toBe(true);
            if (width === 390) {
              expect(stack.width, `${file} ${theme}`).toBeGreaterThan(160);
              expect(stack.mailHeight, `${file} ${theme} mailto`).toBeGreaterThanOrEqual(44);
              expect(stack.pad, `${file} ${theme} mailto`).toBeGreaterThan(0);
              const overlap = await session.evaluate<{ hitboxes: boolean; nextLine: boolean }>(`(() => {
                const links = [...document.querySelectorAll(".seller-notice a")].map((node) => node.getBoundingClientRect());
                const hitboxes = links.some((box, index) => links.slice(index + 1).some((other) => box.bottom > other.top + 0.5 && other.bottom > box.top + 0.5 && box.right > other.left && other.right > box.left));
                const mail = document.querySelector(".seller-notice a[href^='mailto:']");
                const row = mail?.closest(".kv > div");
                const next = row?.nextElementSibling;
                const mailBox = mail ? mail.getBoundingClientRect() : null;
                const nextBox = next ? next.getBoundingClientRect() : null;
                const nextLine = Boolean(mailBox && nextBox && mailBox.bottom > nextBox.top + 0.5);
                return { hitboxes, nextLine };
              })()`);
              expect(overlap.hitboxes, `${file} ${theme} hitboxes`).toBe(false);
              expect(overlap.nextLine, `${file} ${theme} next line`).toBe(false);
            } else {
              expect(stack.pad, `${file} ${theme} mailto`).toBe(0);
            }
          }
          if (file === "safety") {
            const accent = await session.evaluate<{ accent: string; variable: string }>(`(() => {
              const box = document.querySelector('input[type="checkbox"]');
              const style = box ? getComputedStyle(box) : null;
              return {
                accent: style ? style.accentColor : "",
                variable: getComputedStyle(document.documentElement).getPropertyValue("--color-accent-text").trim(),
              };
            })()`);
            expect(accent.variable, `${theme} accent variable`).toMatch(/^#[0-9a-f]{6}$/i);
            expect(accent.accent.replaceAll(" ", ""), `${theme} checkbox`).toBe(
              theme === "dark" ? "rgb(198,244,50)" : "rgb(74,101,0)",
            );
          }
          if (file === "report" && width === 390) {
            const link = await session.evaluate<{ height: number }>(`(() => {
              const node = document.querySelector('.parts-note a[href^="mailto:"]');
              return { height: node ? node.getBoundingClientRect().height : 0 };
            })()`);
            expect(link.height, `${theme} mailto`).toBeGreaterThanOrEqual(44);
          }
          if (file === "report") {
            const violations = await session.evaluate<string[]>(
              `axe.run(document, { resultTypes: ["violations"] }).then((result) => result.violations.map((item) => item.id + " " + item.nodes.slice(0, 2).map((node) => node.target.join(" ")).join(",")))`,
            );
            expect(violations, `${theme} ${width}`).toEqual([]);
          }
        }
      }
    }
    const text = await session.evaluate<string>(`document.body.innerText`);
    expect(text.length).toBeGreaterThan(0);
  } finally {
    await server.close();
    await session.close();
  }
});
