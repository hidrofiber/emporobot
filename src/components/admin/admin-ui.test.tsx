import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { mapOps } from "@/lib/admin/ops";
import { opsCopy } from "@/lib/admin/ops-copy";
import { AdminDashboard } from "./dashboard";
import { ListingsPanel } from "./listings-panel";
import { LoginPanel } from "./login-panel";
import { ReportsPanel } from "./reports-panel";
import { ProtocolPanel } from "./protocol-panel";
import { AdminShell } from "./shell";
import { UsersPanel } from "./users-panel";
import { WaitlistPanel } from "./waitlist-panel";
import { buildVisitorModel } from "@/lib/admin/analytics";
import { adminCopy } from "@/lib/admin/copy";
import { presetRange } from "@/lib/admin/dates";
import { protocolCopy } from "@/lib/admin/protocol-copy";
import type { AuditRow, ErrorRow } from "@/lib/admin/protocol";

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
  expect(shell.match(/Noch nicht verfügbar/g)).toHaveLength(4);
  expect(shell).toMatch(/Protokoll<\/button>/);
  expect(shell).toContain("nav-off");
  expect(shell).toContain("bottomnav");
  expect(shell).toContain("more-sheet");
  expect(shell).toContain('href="/de/admin/"');
  expect(shell).toContain('href="/en/admin/"');
  expect(shell).toContain("Inhaber · 2FA aktiv");
  expect(shell).toContain("Abmelden");
  expect(shell).not.toContain("Demnächst");
  expect(shell).not.toContain("Coming soon");
  expect(shell).not.toContain("Not yet available");
  expect(shell).not.toContain("Youssef");

  const englishShell = renderToStaticMarkup(
    <AdminShell locale="en" copy={adminCopy("en")} email={null} role="admin" remainingMs={30 * 60 * 1000} view="audit" theme="light" onView={noop} onSignOut={noop}>
      <p>Content</p>
    </AdminShell>,
  );
  expect(englishShell.match(/Not available yet/g)).toHaveLength(4);
  expect(englishShell).toMatch(/Audit log<\/button>/);
  expect(englishShell).toContain('aria-pressed="true"');
  expect(englishShell).not.toContain("Not yet available");
  expect(englishShell).not.toContain("Coming soon");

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
      systemText="0"
      systemDetail={de.systemOk}
      systemAlert={false}
      counts={null}
      countsStatus="loading"
      onOpenLog={noop}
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

  const empty = mapOps({
    signups: [],
    profiles: [],
    states: [],
    roles: [],
    listings: [],
    reviews: [],
    requests: [],
    reports: [],
    pending: [],
  }, Date.parse("2026-12-01T00:00:00Z"));
  expect(empty.counts).toEqual({
    registrations: 0,
    registrationsPrior: 0,
    activeListings: 0,
    inReview: 0,
    inquiries: 0,
    waitlist: 0,
    waitlistDe: 0,
    waitlistEn: 0,
    openReports: 0,
    overdueReports: 0,
  });
  const text = opsCopy("de");
  const english = opsCopy("en");
  const panels = [
    renderToStaticMarkup(<WaitlistPanel copy={text} locale="de" ops={empty} userId={null} busy={false} notice={null} onRun={async () => null} />),
    renderToStaticMarkup(<ListingsPanel copy={text} locale="de" ops={empty} busy={false} notice={null} onRun={async () => null} />),
    renderToStaticMarkup(<UsersPanel copy={text} locale="de" ops={empty} userId={null} busy={false} notice={null} onRun={async () => null} />),
    renderToStaticMarkup(<ReportsPanel copy={text} locale="de" ops={empty} busy={false} notice={null} onRun={async () => null} />),
    renderToStaticMarkup(<ReportsPanel copy={english} locale="en" ops={empty} busy={false} notice={null} onRun={async () => null} />),
  ].join("\n");
  expect(panels).toContain("Noch keine Einträge");
  expect(panels).toContain("Keine Inserate warten");
  expect(panels).toContain("Noch keine Konten");
  expect(panels).toContain("Keine Meldungen");
  expect(panels.toLowerCase()).toContain("not available yet");
  expect(panels.toLowerCase()).toContain("noch nicht verfügbar");
  expect(panels).not.toContain("Not yet available");
  expect(panels).not.toContain("FANUC");
  expect(panels).not.toContain("@");

  const overview = renderToStaticMarkup(
    <AdminDashboard
      copy={de}
      locale="de"
      view="overview"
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
      systemText="0"
      systemDetail={de.systemOk}
      systemAlert={false}
      counts={empty.counts}
      countsStatus="ready"
      onOpenLog={noop}
      onView={noop}
      onPreset={noop}
      onDraftFrom={noop}
      onDraftTo={noop}
      onApplyRange={noop}
    />,
  );
  expect(overview).toContain("Fehler 24 Stunden");
  expect(overview).toContain("Technik-Log öffnen");
  expect(overview).toContain(">0<");
  expect(overview).toContain("Keine offenen Fehler");
  expect(overview).toContain("Keine schweren Fehler");
  expect(overview).not.toContain("Noch nicht verfügbar");
  expect(overview).not.toContain("Alle Dienste erreichbar");

  const protocolText = protocolCopy("de");
  const stamp = new Date().toISOString();
  const auditRow: AuditRow = {
    id: "audit-1",
    at: stamp,
    actorId: null,
    actorAal: "service",
    action: "error.resolve",
    targetTable: "error_log",
    targetId: "err-1",
    before: { resolved: false },
    after: { resolved: true },
    reason: null,
  };
  const errorRow: ErrorRow = {
    id: "err-1",
    at: stamp,
    lastSeenAt: stamp,
    source: "web",
    level: "warn",
    code: null,
    message: "timeout",
    path: "/de/suche",
    release: null,
    fingerprint: "fp-timeout",
    count: 1,
    resolvedAt: null,
    resolvedNote: null,
  };
  const auditHtml = renderToStaticMarkup(
    <ProtocolPanel copy={protocolText} locale="de" pane="audit" onPane={noop} audit={[]} errors={[]} auditStatus="ready" errorStatus="ready" actors={[]} busy={false} notice={null} onResolve={async () => undefined} />,
  );
  expect(auditHtml).toContain("Noch keine Einträge");
  expect(auditHtml).toContain("Kein Ändern und kein Löschen");
  expect(auditHtml).toContain("immutable");
  expect(auditHtml).not.toContain("Als behoben markieren");
  expect(auditHtml).not.toContain("Youssef");

  const filled = renderToStaticMarkup(
    <ProtocolPanel copy={protocolText} locale="de" pane="audit" onPane={noop} audit={[auditRow]} errors={[errorRow]} auditStatus="ready" errorStatus="ready" actors={[]} busy={false} notice={null} onResolve={async () => undefined} />,
  );
  expect(filled).toContain("error.resolve");
  expect(filled).toContain("System");
  expect(filled).toContain("CSV exportieren");
  expect(filled).not.toMatch(/>(Löschen|Bearbeiten)</);

  const errorsHtml = renderToStaticMarkup(
    <ProtocolPanel copy={protocolText} locale="de" pane="errors" onPane={noop} audit={[]} errors={[]} auditStatus="ready" errorStatus="ready" actors={[]} busy={false} notice={null} onResolve={async () => undefined} />,
  );
  expect(errorsHtml).toContain("Keine Fehler");
  expect(errorsHtml).not.toContain("Als behoben markieren");

  const openError = renderToStaticMarkup(
    <ProtocolPanel copy={protocolCopy("en")} locale="en" pane="errors" onPane={noop} audit={[]} errors={[errorRow]} auditStatus="ready" errorStatus="ready" actors={[]} busy={false} notice={null} onResolve={async () => undefined} />,
  );
  expect(openError).toContain("Open");
  expect(openError).toContain("Warning");
  expect(openError).toContain("Mark as resolved");
  expect(openError).toContain("/de/suche");
  expect(openError).not.toContain("Not yet available");
  expect(openError).not.toContain("@");
});
