import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { launchHeadlessChrome, serveStatic, type HeadlessSession } from "@/lib/testing/headless-chrome";
import { buildStaticExport, readClientChunks } from "@/lib/testing/static-export";

const root = process.cwd();
const onDir = ".next-export-waitlist-on";
const offDir = ".next-export-waitlist-off";
const supabaseUrl = "https://example.supabase.co";

describe("waitlist public env", () => {
  test(
    "the built client inlines the waitlist flag and drops the endpoint without it",
    async () => {
      await rm(path.join(root, onDir), { recursive: true, force: true });
      await buildStaticExport(onDir, {
        NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "1",
        NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_example",
      });
      const onChunks = await readClientChunks(onDir);
      const signupChunk = onChunks.find((chunk) => chunk.text.includes("waitlist-signup"));
      expect(signupChunk, "client chunk with waitlist-signup").toBeTruthy();
      expect(signupChunk?.text).toContain(supabaseUrl);
      expect(signupChunk?.text).not.toContain("process.env.NEXT_PUBLIC_SUPABASE_URL");
      expect(signupChunk?.text).not.toContain("process.env.NEXT_PUBLIC_WAITLIST_DOI_ENABLED");

      await rm(path.join(root, offDir), { recursive: true, force: true });
      await buildStaticExport(offDir, {
        NEXT_PUBLIC_WAITLIST_DOI_ENABLED: "",
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      });
      const offChunks = await readClientChunks(offDir);
      expect(offChunks.map((chunk) => chunk.text).join("\n")).not.toContain(supabaseUrl);
      const offHome = await readFile(path.join(root, offDir, "de/index.html"), "utf8");
      expect(offHome).toContain("Die Warteliste ist noch nicht verfügbar. Es werden keine Daten gespeichert.");
    },
    240_000,
  );

  test(
    "the hydrated form stays open only when the flag was built in",
    async (ctx) => {
      const launch = await launchHeadlessChrome("waitlist");
      if (!launch.ok) ctx.skip(launch.reason);
      if (!launch.ok) return;
      try {
        await expectHydrated(launch.session, onDir, {
          homeIncludes: "Bestätigungslink",
          homeExcludes: "Die Warteliste ist noch nicht verfügbar.",
          confirmExcludes: "nicht eingerichtet",
          fieldsetDisabled: false,
        });
        await expectHydrated(launch.session, offDir, {
          homeIncludes: "Die Warteliste ist noch nicht verfügbar. Es werden keine Daten gespeichert.",
          homeExcludes: "Bestätigungslink",
          confirmExcludes: "Der Link wird geprüft.",
          fieldsetDisabled: true,
        });
      } finally {
        await launch.session.close();
      }
    },
    180_000,
  );
});

async function expectHydrated(
  session: HeadlessSession,
  dir: string,
  expected: { homeIncludes: string; homeExcludes: string; confirmExcludes: string; fieldsetDisabled: boolean },
) {
  const server = await serveStatic(path.join(root, dir));
  try {
    session.resetPageLog();
    await session.goto(`http://127.0.0.1:${server.port}/de/`);
    await delay(1200);
    const home = await session.evaluate<{ note: string; disabled: boolean | null }>(`(() => {
      const note = document.querySelector("#warteliste [role=status]");
      const fieldset = document.querySelector("#warteliste fieldset");
      return { note: note ? note.textContent.trim() : "", disabled: fieldset ? fieldset.disabled : null };
    })()`);
    expect(home.note).toContain(expected.homeIncludes);
    expect(home.note).not.toContain(expected.homeExcludes);
    expect(home.disabled).toBe(expected.fieldsetDisabled);

    await session.goto(`http://127.0.0.1:${server.port}/de/waitlist/confirm/`);
    await delay(1200);
    const confirm = await session.evaluate<{ note: string }>(`(() => {
      const note = document.querySelector(".form-card [role=status]");
      return { note: note ? note.textContent.trim() : "" };
    })()`);
    expect(confirm.note).not.toContain(expected.confirmExcludes);
    expect(session.blocked.every((url) => url.includes("example.supabase.co"))).toBe(true);
  } finally {
    await server.close();
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
