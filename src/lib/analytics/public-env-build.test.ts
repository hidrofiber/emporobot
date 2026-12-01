import { cp, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { launchHeadlessChrome, serveStatic, type HeadlessSession } from "@/lib/testing/headless-chrome";
import { buildStaticExport, readClientChunks } from "@/lib/testing/static-export";

const root = process.cwd();
const onDir = ".next-export-analytics-on";
const offDir = ".next-export-analytics-off";
const supabaseUrl = "https://example.supabase.co";

const PROBE = `(() => {
  const probe = { hits: [], storage: [] };
  window.__analyticsProbe = probe;
  navigator.sendBeacon = (url, data) => {
    const hit = { url: String(url), body: "", done: false, path: location.pathname, via: "beacon" };
    probe.hits.push(hit);
    const finish = (body) => { hit.body = body; hit.done = true; };
    if (data && typeof data.text === "function") data.text().then(finish, () => finish(""));
    else finish(typeof data === "string" ? data : "");
    return true;
  };
  const origFetch = window.fetch;
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (String(url).includes("supabase.co")) {
      probe.hits.push({
        url: String(url),
        body: typeof init?.body === "string" ? init.body : "",
        done: true,
        path: location.pathname,
        via: "fetch",
      });
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return origFetch(input, init);
  };
  const storageKind = (storage) => storage === window.localStorage ? "local" : storage === window.sessionStorage ? "session" : "other";
  for (const name of ["getItem", "setItem", "removeItem", "clear"]) {
    const orig = Storage.prototype[name];
    Storage.prototype[name] = function (...args) {
      probe.storage.push({ op: name, kind: storageKind(this), key: String(args[0] ?? "") });
      return orig.apply(this, args);
    };
  }
  const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
  if (cookie && cookie.get && cookie.set) {
    Object.defineProperty(Document.prototype, "cookie", {
      configurable: true,
      get() {
        probe.storage.push({ op: "get", kind: "cookie", key: "" });
        return cookie.get.call(this);
      },
      set(value) {
        probe.storage.push({ op: "set", kind: "cookie", key: String(value) });
        return cookie.set.call(this, value);
      },
    });
  }
})();`;

describe("analytics public env", () => {
  test(
    "the built client inlines the analytics flag and omits the beacon without it",
    async () => {
      await rm(path.join(root, onDir), { recursive: true, force: true });
      await buildStaticExport(onDir, {
        NEXT_PUBLIC_ANALYTICS_ENABLED: "1",
        NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
        NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "",
      });
      const onChunks = await readClientChunks(onDir);
      const beaconChunk = onChunks.find((chunk) => chunk.text.includes("sendBeacon") && chunk.text.includes(supabaseUrl));
      expect(beaconChunk, "client chunk with the beacon").toBeTruthy();
      expect(beaconChunk?.text).toContain('NEXT_PUBLIC_ANALYTICS_ENABLED:"1"');
      expect(beaconChunk?.text).toContain(`NEXT_PUBLIC_SUPABASE_URL:"${supabaseUrl}"`);
      expect(beaconChunk?.text).toContain("/functions/v1/");
      expect(beaconChunk?.text).not.toContain("process.env.NEXT_PUBLIC_");

      await rm(path.join(root, offDir), { recursive: true, force: true });
      await buildStaticExport(offDir, {
        NEXT_PUBLIC_ANALYTICS_ENABLED: "",
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
        NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "",
      });
      const offText = (await readClientChunks(offDir)).map((chunk) => chunk.text).join("\n");
      expect(offText).not.toContain(supabaseUrl);
      expect(offText).not.toContain("sendBeacon");
      expect(offText).not.toContain("NEXT_PUBLIC_ANALYTICS_ENABLED");
      const offHome = await readFile(path.join(root, offDir, "de/index.html"), "utf8");
      expect(offHome).not.toContain("sendBeacon");
      expect(offHome).not.toContain(supabaseUrl);
    },
    240_000,
  );

  test(
    "the beacon fires after hydration, skips admin routes, and stores nothing",
    async (ctx) => {
      const launch = await launchHeadlessChrome("analytics");
      if (!launch.ok) ctx.skip(launch.reason);
      if (!launch.ok) return;
      const session = launch.session;
      try {
        await session.install(PROBE);
        const beaconName = await beaconChunkName(onDir);
        await expectAdminSilent(session, onDir, "/de/admin/", beaconName);
        await expectAdminSilent(session, onDir, "/en/admin/", beaconName);
        await publishAdminCopies(onDir);
        await expectTracked(session, onDir, "/de/", beaconName);
        await expectAdminSilent(session, onDir, "/de/admin/", beaconName);
        await expectAdminSilent(session, onDir, "/admin/", beaconName);

        const offServer = await serveStatic(path.join(root, offDir));
        try {
          session.resetPageLog();
          await session.goto(`http://127.0.0.1:${offServer.port}/de/`);
          await delay(1500);
          const off = await readProbe(session);
          expect(off.hits).toEqual([]);
          expect(session.blocked).toEqual([]);
        } finally {
          await offServer.close();
        }
      } finally {
        await session.close();
      }
    },
    180_000,
  );
});

async function beaconChunkName(dir: string) {
  const chunks = await readClientChunks(dir);
  const beacon = chunks.find((chunk) => chunk.text.includes("sendBeacon") && chunk.text.includes(supabaseUrl));
  if (!beacon) throw new Error("beacon chunk missing from the enabled export");
  return path.basename(beacon.file);
}

async function publishAdminCopies(dir: string) {
  const home = path.join(root, dir, "de/index.html");
  for (const target of ["de/admin/index.html", "admin/index.html"]) {
    const dest = path.join(root, dir, target);
    await mkdir(path.dirname(dest), { recursive: true });
    await cp(home, dest);
  }
}

async function expectTracked(session: HeadlessSession, dir: string, route: string, beaconName: string) {
  const server = await serveStatic(path.join(root, dir));
  try {
    session.resetPageLog();
    await session.goto(`http://127.0.0.1:${server.port}${route}`);
    const probe = await pollProbe(session, (value) => value.hits.some((hit) => hit.done && hit.body.includes("pageview")));
    expect(probe.hits, JSON.stringify(probe.hits)).toHaveLength(1);
    const hit = probe.hits[0];
    expect(hit?.url).toBe(`${supabaseUrl}/functions/v1/track`);
    expect(hit?.via).toBe("beacon");
    expect(hit?.path).toBe(route);
    const body = JSON.parse(hit?.body ?? "") as { event?: string; path?: string };
    expect(body).toMatchObject({ event: "pageview", path: route });
    expect(JSON.stringify(body)).not.toContain("@");
    expect(probe.reporter).toBe(true);
    expect(probe.scripts.some((src) => src.includes(beaconName))).toBe(true);
    expect(unexpectedStorage(probe.storage), JSON.stringify(probe.storage)).toEqual([]);
    expect(session.blocked, session.blocked.join("\n")).toEqual([]);
    expect(session.exceptions, session.exceptions.join("\n")).toEqual([]);
  } finally {
    await server.close();
  }
}

async function expectAdminSilent(session: HeadlessSession, dir: string, route: string, beaconName: string) {
  const server = await serveStatic(path.join(root, dir));
  try {
    session.resetPageLog();
    await session.goto(`http://127.0.0.1:${server.port}${route}`);
    await delay(1500);
    const probe = await readProbe(session);
    expect(probe.path).toBe(route);
    expect(probe.hits, JSON.stringify(probe.hits)).toEqual([]);
    expect(probe.reporter).toBe(false);
    expect(probe.scripts.some((src) => src.includes(beaconName))).toBe(true);
    expect(unexpectedStorage(probe.storage), JSON.stringify(probe.storage)).toEqual([]);
    expect(session.blocked, session.blocked.join("\n")).toEqual([]);
    // The home document is served at the admin URL on purpose, so React reports
    // that the prerendered route and the browser location differ. The beacon
    // still reads location and must not send.
    const unexpected = session.exceptions.filter((error) => !error.includes("react.dev/errors/418"));
    expect(unexpected, unexpected.join("\n")).toEqual([]);
  } finally {
    await server.close();
  }
}

type Probe = {
  hits: { url: string; body: string; done: boolean; path: string; via: string }[];
  storage: { op: string; kind: string; key: string }[];
  reporter: boolean;
  scripts: string[];
  path: string;
};

// The beacon itself stores nothing. The theme script only reads emporobot-theme.
// Importing the auth client probes localStorage once (lswt- write test and the
// GoTrue debug flag) even while the anon key is empty and auth stays off.
function unexpectedStorage(events: { op: string; kind: string; key: string }[]) {
  return events.filter((event) => {
    if (event.kind === "local" && event.op === "getItem" && event.key === "emporobot-theme") return false;
    if (event.kind === "local" && event.key === "supabase.gotrue-js.locks.debug") return false;
    if (event.kind === "local" && event.key.startsWith("lswt-") && (event.op === "setItem" || event.op === "removeItem")) {
      return false;
    }
    return true;
  });
}

async function pollProbe(session: HeadlessSession, ready: (probe: Probe) => boolean) {
  const started = Date.now();
  let probe = await readProbe(session);
  while (!ready(probe) && Date.now() - started < 8_000) {
    await delay(100);
    probe = await readProbe(session);
  }
  return probe;
}

function readProbe(session: HeadlessSession) {
  return session.evaluate<Probe>(`(() => {
    const probe = window.__analyticsProbe || { hits: [], storage: [] };
    return {
      hits: probe.hits.slice(),
      storage: probe.storage.slice(),
      reporter: typeof window.onerror === "function",
      scripts: performance.getEntriesByType("resource").map((entry) => entry.name),
      path: location.pathname,
    };
  })()`);
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
