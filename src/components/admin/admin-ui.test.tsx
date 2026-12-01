import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { AdminDashboard } from "./dashboard";
import { LoginPanel } from "./login-panel";
import { AdminShell } from "./shell";
import { buildVisitorModel } from "@/lib/admin/analytics";
import { adminCopy } from "@/lib/admin/copy";
import { presetRange } from "@/lib/admin/dates";

const noop = () => undefined;

test("login renders the closed states without a network form when Supabase is absent", () => {
  const de = adminCopy("de");
  const off = renderToStaticMarkup(
    <LoginPanel copy={de} phase={{ kind: "unconfigured" }} notice={null} pending={false} onPassword={noop} onCode={noop} onOtherAccount={noop} onSignOut={noop} />,
  );
  expect(off).toContain("Die Anmeldung ist in diesem Build nicht eingerichtet");
  expect(off).not.toContain("<form");
  expect(off).not.toContain("428");

  const password = renderToStaticMarkup(
    <LoginPanel copy={de} phase={{ kind: "password-error", email: "" }} notice={null} pending={false} onPassword={noop} onCode={noop} onOtherAccount={noop} onSignOut={noop} />,
  );
  expect(password).toContain('aria-invalid="true"');
  expect(password).toContain('role="status"');
  expect(password).toContain("Anmeldung fehlgeschlagen. E-Mail oder Passwort prüfen.");

  const en = adminCopy("en");
  const totp = renderToStaticMarkup(
    <LoginPanel copy={en} phase={{ kind: "totp", email: null, factorId: "factor", invalid: true }} notice={null} pending={false} onPassword={noop} onCode={noop} onOtherAccount={noop} onSignOut={noop} />,
  );
  expect(totp).toContain('aria-invalid="true"');
  expect(totp).toContain("Code invalid or expired. Enter a new code.");
  expect(totp).toContain('aria-label="Digit 1"');

  const missing = renderToStaticMarkup(
    <LoginPanel copy={de} phase={{ kind: "missing-2fa", email: null }} notice={null} pending={false} onPassword={noop} onCode={noop} onOtherAccount={noop} onSignOut={noop} />,
  );
  expect(missing).toContain("bleibt der Admin-Bereich leer");
  expect(missing).not.toContain("<form");

  const denied = renderToStaticMarkup(
    <LoginPanel copy={en} phase={{ kind: "not-admin", email: null }} notice={null} pending={false} onPassword={noop} onCode={noop} onOtherAccount={noop} onSignOut={noop} />,
  );
  expect(denied).toContain("does not have admin access");
  expect(denied).toContain("Sign out");
});

test("the shell marks later sections and the dashboard has an honest empty state", () => {
  const de = adminCopy("de");
  const shell = renderToStaticMarkup(
    <AdminShell locale="de" copy={de} email="a@example.com" role="owner" remainingMs={30 * 60 * 1000} view="overview" theme="dark" onView={noop} onSignOut={noop}>
      <p>Inhalt</p>
    </AdminShell>,
  );
  expect(shell).toContain("Noch nicht verfügbar");
  expect(shell).toContain("nav-off");
  expect(shell).toContain("bottomnav");
  expect(shell).toContain("more-sheet");
  expect(shell).toContain('href="/de/admin/"');
  expect(shell).toContain('href="/en/admin/"');
  expect(shell).toContain("Inhaber · 2FA aktiv");
  expect(shell).toContain("Abmelden");
  expect(shell).not.toContain("Demnächst");
  expect(shell).not.toContain("Youssef");

  const model = buildVisitorModel({ rows: [], funnels: [], range: presetRange("30", "2026-11-30"), today: "2026-11-30", locale: "de" });
  const board = renderToStaticMarkup(
    <AdminDashboard
      copy={de}
      locale="de"
      view="visitors"
      preset="30"
      rangeFrom="2026-11-01"
      rangeTo="2026-11-30"
      draftFrom=""
      draftTo=""
      rangeError={null}
      model={model}
      figureStatus="ready"
      errorText="0"
      errorDetail={de.errorsNone}
      errorAlert={false}
      onView={noop}
      onPreset={noop}
      onDraftFrom={noop}
      onDraftTo={noop}
      onApplyRange={noop}
    />,
  );
  expect(board).toContain("Cookiefrei, aggregiert");
  expect(board).toContain("Noch keine Besucherdaten in diesem Zeitraum.");
  expect(board).toContain("empty");
  expect(board).not.toContain("1.184");
  expect(board).not.toContain("schweißroboter");

  const source = [
    readFileSync("src/components/admin/admin-app.tsx", "utf8"),
    readFileSync("src/components/admin/dashboard.tsx", "utf8"),
    readFileSync("src/components/admin/shell.tsx", "utf8"),
  ].join("\n");
  expect(source).not.toMatch(/trackEvent|sendBeacon|document\.cookie/);
  expect(source).toContain("getBasePath()");
});
