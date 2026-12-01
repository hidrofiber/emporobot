import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ListingPhotoStep } from "@/components/listing-photo-step";
import type { ListingImageDraft } from "@/lib/listings/store";
import { launchHeadlessChrome, serveStatic } from "@/lib/testing/headless-chrome";

const root = process.cwd();
const inserat = path.join(root, "out/de/inserat/index.html");
const built = existsSync(inserat);
const prefixed = built && readFileSync(inserat, "utf8").includes("/emporobot/_next");

test("the photo step offers a named 90 degree rotate control in both locales", () => {
  const idle = markup("de", null);
  expect(idle).toContain("90° drehen");
  expect(idle).toContain("Hoch");
  expect(idle).toContain("Runter");
  expect(idle).toContain("Als Titelbild");
  expect(idle).toContain("Löschen");
  expect(idle).toContain('aria-label="IMG_4770.jpeg um 90° drehen"');
  expect(idle).not.toContain("aria-busy");
  const busy = markup("de", "cover-key");
  expect(busy).toContain('aria-busy="true"');
  expect(busy).toContain('aria-label="IMG_4770.jpeg wird gedreht"');
  expect(busy).toContain("disabled");
  const english = markup("en", null);
  expect(english).toContain("Rotate 90°");
  expect(english).toContain('aria-label="Rotate IMG_4770.jpeg 90°"');
  expect(english).toContain("Up");
  expect(english).toContain("Down");
  expect(english).toContain("Use as cover");
  expect(english).toContain("Delete");
});

test.skipIf(!built)(
  "photo step rotate buttons stay tappable in both themes, locales and viewports",
  async () => {
    const serveDir = path.join("/tmp", "emporobot-photo-step");
    mkdirSync(serveDir, { recursive: true });
    const prefix = prefixed ? "/emporobot" : "";
    if (prefixed) {
      const link = path.join(serveDir, "emporobot");
      if (!existsSync(link)) symlinkSync(path.join(root, "out"), link);
    }
    const server = await serveStatic(prefixed ? serveDir : path.join(root, "out"));
    const launched = await launchHeadlessChrome("photo-step");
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
        for (const locale of ["de", "en"] as const) {
          for (const theme of ["light", "dark"]) {
            for (const rotating of [null, "cover-key"] as const) {
              session.resetPageLog();
              await session.goto(`http://127.0.0.1:${server.port}${prefix}/${locale}/inserat/`);
              await session.evaluate(`document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`);
              const html = markup(locale, rotating);
              const measured = await session.evaluate<Measure>(probe(html, viewport.mobile));
              const where = `${locale} ${viewport.width} ${theme} ${rotating ? "busy" : "idle"}`;
              expect(measured.overflow, where).toBe(false);
              expect(measured.past, where).toEqual([]);
              expect(measured.hits, where).toEqual([]);
              expect(measured.label, where).toBe(locale === "de" ? "90° drehen" : "Rotate 90°");
              expect(measured.count, where).toBe(2);
              expect(measured.visible, where).toBe(true);
              if (viewport.mobile) expect(measured.height, where).toBeGreaterThanOrEqual(44);
              if (rotating) {
                expect(measured.busy, where).toBe(true);
                expect(measured.disabled, where).toBe(true);
              }
              expect(session.blocked, where).toEqual([]);
            }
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

type Measure = {
  overflow: boolean;
  past: string[];
  hits: string[];
  label: string;
  count: number;
  height: number;
  visible: boolean;
  busy: boolean;
  disabled: boolean;
};

function markup(locale: "de" | "en", rotatingKey: string | null) {
  return renderToStaticMarkup(
    createElement(
      "div",
      { id: "photo-probe" },
      createElement(ListingPhotoStep, {
        locale,
        fileId: "photo-files",
        images: [image("cover-key", "IMG_4770.jpeg", true), image("second-key", "detail.png", false)],
        note: "",
        rotatingKey,
        onAdd: () => undefined,
        onChange: () => undefined,
        onRotate: () => undefined,
      }),
    ),
  );
}

function image(localKey: string, name: string, isCover: boolean): ListingImageDraft {
  return {
    localKey,
    id: null,
    name,
    storagePath: null,
    previewUrl: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
    bytes: null,
    contentType: "image/jpeg",
    isCover,
  };
}

function probe(html: string, mobile: boolean) {
  return `(() => {
    document.getElementById("photo-probe")?.remove();
    const main = document.querySelector("main") || document.body;
    main.insertAdjacentHTML("beforeend", ${JSON.stringify(html)});
    const root = document.getElementById("photo-probe");
    const nodes = [...root.querySelectorAll("button, .fn, .ph-art")].map((node) => ({
      kind: (node.getAttribute("data-rotate") ? "rotate" : node.className || node.tagName) + ":" + (node.textContent || "").trim().slice(0, 24),
      rect: node.getBoundingClientRect(),
    })).filter((node) => node.rect.width > 1 && node.rect.height > 1);
    const hits = [];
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
    const past = [];
    for (const node of nodes) {
      if (node.rect.left < -1 || node.rect.right > window.innerWidth + 1) past.push(node.kind);
    }
    const button = root.querySelector("[data-rotate]");
    const box = button ? button.getBoundingClientRect() : { width: 0, height: 0 };
    const style = button ? getComputedStyle(button) : null;
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      past,
      hits,
      label: button ? button.textContent.trim() : "",
      count: root.querySelectorAll("[data-rotate]").length,
      height: Math.round(box.height),
      visible: box.width > 1 && box.height > 1 && style && style.display !== "none" && style.visibility !== "hidden",
      busy: button ? button.getAttribute("aria-busy") === "true" : false,
      disabled: button ? button.disabled : false,
      mobile: ${mobile ? "true" : "false"},
    };
  })()`;
}
