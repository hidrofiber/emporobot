import { expect, test } from "vitest";
import { formatStamp } from "./dates";
import {
  actorLabel,
  auditCsv,
  auditFromRow,
  errorFromRow,
  filterAudit,
  filterErrors,
  openErrorsSince,
  openFatalCount,
  type ActorRef,
  type AuditRow,
  type ErrorRow,
} from "./protocol";
import { protocolCopy } from "./protocol-copy";

const actors: ActorRef[] = [{ id: "acct-1", name: "Ada", owner: true }];

const audit: AuditRow = {
  id: "row-1",
  at: "2026-11-20T10:00:00.000Z",
  actorId: "acct-1",
  actorAal: "aal2",
  action: "waitlist.delete",
  targetTable: "waitlist",
  targetId: "signup-1",
  before: { status: "pending" },
  after: null,
  reason: " =1+1",
};

const older: AuditRow = {
  ...audit,
  id: "row-old",
  at: "2026-01-01T10:00:00.000Z",
  action: "profile.export",
  targetTable: "profiles",
  reason: "auskunft",
  actorId: null,
};

function error(patch: Partial<ErrorRow> = {}): ErrorRow {
  return {
    id: "err-1",
    at: "2026-11-30T08:00:00.000Z",
    lastSeenAt: "2026-11-30T12:00:00.000Z",
    source: "web",
    level: "warn",
    code: null,
    message: "timeout",
    path: "/de/suche",
    release: null,
    fingerprint: "fp-timeout",
    count: 2,
    resolvedAt: null,
    resolvedNote: null,
    ...patch,
  };
}

test("open error counts ignore resolved rows and keep a real zero", () => {
  const now = Date.parse("2026-12-01T00:00:00.000Z");
  const rows = [
    error(),
    error({ id: "err-old", lastSeenAt: "2026-11-01T00:00:00.000Z", count: 4, level: "fatal" }),
    error({ id: "err-done", resolvedAt: "2026-11-30T13:00:00.000Z", count: 9, level: "fatal" }),
  ];
  expect(openErrorsSince(rows, now - 24 * 60 * 60 * 1000)).toBe(2);
  expect(openFatalCount(rows)).toBe(4);
  expect(openErrorsSince([], now)).toBe(0);
  expect(openFatalCount([])).toBe(0);
});

test("audit filters cover action, target, period and search, and the csv stays safe", () => {
  const labels = { systemActor: "System", unknownActor: "Unbekanntes Konto", owner: "Inhaber" };
  const rows = filterAudit(
    [audit, older],
    { query: "waitlist", action: "all", target: "all", period: "all", today: "2026-12-01" },
    actors,
    labels,
  );
  expect(rows.map((row) => row.id)).toEqual(["row-1"]);
  expect(filterAudit([audit, older], { query: "", action: "profile.export", target: "profiles", period: "30", today: "2026-12-01" }, actors, labels)).toEqual([]);
  expect(filterAudit([older], { query: "", action: "all", target: "all", period: "all", today: "2026-12-01" }, actors, labels)).toEqual([older]);
  expect(actorLabel(null, actors, labels.systemActor, labels.unknownActor, labels.owner)).toBe("System");
  expect(actorLabel("acct-1", actors, labels.systemActor, labels.unknownActor, labels.owner)).toBe("Ada · Inhaber");
  expect(actorLabel("missing", actors, labels.systemActor, labels.unknownActor, labels.owner)).toBe("Unbekanntes Konto");

  const copy = protocolCopy("de");
  const csv = auditCsv([audit], actors, {
    time: copy.time,
    actor: copy.actor,
    action: copy.action,
    target: copy.target,
    targetId: copy.targetId,
    reason: copy.reason,
    before: copy.before,
    after: copy.after,
    ...labels,
  }, (iso) => formatStamp(iso, "de"));
  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(csv).toContain("' =1+1");
  expect(csv).toContain("Ada · Inhaber");
  expect(csv).not.toContain("\0");

  expect(auditFromRow({ id: "a", at: "2026-11-20T10:00:00.000Z", actor_aal: "aal2", action: "x", target_table: "waitlist" })?.targetId).toBeNull();
  expect(errorFromRow({ id: "e", at: "t", last_seen_at: "t", source: "web", level: "nope", message: "m", fingerprint: "f", count: 1 })).toBeNull();
});

test("error filters use status, severity and search", () => {
  const open = error();
  const resolved = error({ id: "err-2", level: "fatal", message: "disk", fingerprint: "fp-disk", resolvedAt: "2026-11-30T18:00:00.000Z", path: "/api" });
  expect(filterErrors([open, resolved], { query: "", status: "open", level: "all" }).map((row) => row.id)).toEqual(["err-1"]);
  expect(filterErrors([open, resolved], { query: "disk", status: "all", level: "fatal" }).map((row) => row.id)).toEqual(["err-2"]);
  expect(filterErrors([open, resolved], { query: "/de/suche", status: "all", level: "all" }).map((row) => row.id)).toEqual(["err-1"]);
});

test("protocol copy keeps the closed wording exact", () => {
  expect(protocolCopy("de").immutable).toContain("Kein Ändern und kein Löschen");
  expect(protocolCopy("en").resolve).toBe("Mark as resolved");
  expect(protocolCopy("en").immutable).not.toContain("Not yet available");
  expect(protocolCopy("de").immutable).not.toContain("Demnächst");
});
