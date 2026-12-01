import { toCsv } from "./csv";
import { berlinDay, presetRange } from "./dates";

export type AuditRow = {
  id: string;
  at: string;
  actorId: string | null;
  actorAal: string;
  action: string;
  targetTable: string;
  targetId: string | null;
  before: unknown;
  after: unknown;
  reason: string | null;
};

export type ErrorLevel = "warn" | "error" | "fatal";

export type ErrorRow = {
  id: string;
  at: string;
  lastSeenAt: string;
  source: string;
  level: ErrorLevel;
  code: string | null;
  message: string;
  path: string | null;
  release: string | null;
  fingerprint: string;
  count: number;
  resolvedAt: string | null;
  resolvedNote: string | null;
};

export type ActorRef = {
  id: string;
  name: string;
  owner: boolean;
};

export type AuditPeriod = "all" | "7" | "30" | "90";

export type AuditFilter = {
  query: string;
  action: string;
  target: string;
  period: AuditPeriod;
  today: string;
};

export type ErrorFilter = {
  query: string;
  status: "all" | "open" | "resolved";
  level: "all" | ErrorLevel;
};

const LEVELS = new Set<ErrorLevel>(["warn", "error", "fatal"]);

export function auditFromRow(row: Record<string, unknown>): AuditRow | null {
  const id = text(row.id);
  const at = text(row.at);
  const action = text(row.action);
  const targetTable = text(row.target_table);
  const actorAal = text(row.actor_aal);
  if (!id || !at || !action || !targetTable || !actorAal) return null;
  return {
    id,
    at,
    actorId: text(row.actor_id),
    actorAal,
    action,
    targetTable,
    targetId: text(row.target_id),
    before: row.before ?? null,
    after: row.after ?? null,
    reason: text(row.reason),
  };
}

export function errorFromRow(row: Record<string, unknown>): ErrorRow | null {
  const id = text(row.id);
  const at = text(row.at);
  const lastSeenAt = text(row.last_seen_at);
  const source = text(row.source);
  const level = text(row.level);
  const message = text(row.message);
  const fingerprint = text(row.fingerprint);
  const count = numberOrNull(row.count);
  if (!id || !at || !lastSeenAt || !source || !level || !message || !fingerprint || count == null || count < 1) return null;
  if (!LEVELS.has(level as ErrorLevel)) return null;
  return {
    id,
    at,
    lastSeenAt,
    source,
    level: level as ErrorLevel,
    code: text(row.code),
    message,
    path: text(row.path),
    release: text(row.release),
    fingerprint,
    count,
    resolvedAt: text(row.resolved_at),
    resolvedNote: text(row.resolved_note),
  };
}

export function actorLabel(actorId: string | null, actors: ActorRef[], systemActor: string, unknownActor: string, ownerLabel: string) {
  if (!actorId) return systemActor;
  const actor = actors.find((item) => item.id === actorId);
  if (!actor) return unknownActor;
  return actor.owner ? `${actor.name} · ${ownerLabel}` : actor.name;
}

export function jsonText(value: unknown) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "";
  }
}

export function openErrorsSince(rows: ErrorRow[], sinceMs: number) {
  return rows.reduce((sum, row) => {
    if (row.resolvedAt) return sum;
    const seen = Date.parse(row.lastSeenAt);
    if (!Number.isFinite(seen) || seen < sinceMs) return sum;
    return sum + row.count;
  }, 0);
}

export function openFatalCount(rows: ErrorRow[]) {
  return rows.reduce((sum, row) => (row.resolvedAt == null && row.level === "fatal" ? sum + row.count : sum), 0);
}

export function filterAudit(rows: AuditRow[], filter: AuditFilter, actors: ActorRef[], labels: { systemActor: string; unknownActor: string; owner: string }) {
  const needle = filter.query.trim().toLowerCase();
  const range = filter.period === "all" ? null : presetRange(filter.period, filter.today);
  return rows.filter((row) => {
    if (filter.action !== "all" && row.action !== filter.action) return false;
    if (filter.target !== "all" && row.targetTable !== filter.target) return false;
    if (range) {
      const day = berlinDay(row.at);
      if (!day || day < range.from || day > range.to) return false;
    }
    if (!needle) return true;
    const actor = actorLabel(row.actorId, actors, labels.systemActor, labels.unknownActor, labels.owner);
    const hay = [row.action, row.targetTable, row.targetId ?? "", row.reason ?? "", row.actorAal, actor, jsonText(row.before), jsonText(row.after)].join("\n").toLowerCase();
    return hay.includes(needle);
  });
}

export function filterErrors(rows: ErrorRow[], filter: ErrorFilter) {
  const needle = filter.query.trim().toLowerCase();
  return rows.filter((row) => {
    const open = row.resolvedAt == null;
    if (filter.status === "open" && !open) return false;
    if (filter.status === "resolved" && open) return false;
    if (filter.level !== "all" && row.level !== filter.level) return false;
    if (!needle) return true;
    const hay = [row.message, row.fingerprint, row.path ?? "", row.code ?? "", row.source, row.release ?? ""].join("\n").toLowerCase();
    return hay.includes(needle);
  });
}

export function uniqueSorted(values: string[]) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function auditCsv(
  rows: AuditRow[],
  actors: ActorRef[],
  labels: {
    time: string;
    actor: string;
    action: string;
    target: string;
    targetId: string;
    reason: string;
    before: string;
    after: string;
    systemActor: string;
    unknownActor: string;
    owner: string;
  },
  formatTime: (iso: string) => string,
) {
  const headers = [labels.time, labels.actor, labels.action, labels.target, labels.targetId, labels.reason, labels.before, labels.after];
  const body = rows.map((row) => [
    formatTime(row.at),
    actorLabel(row.actorId, actors, labels.systemActor, labels.unknownActor, labels.owner),
    row.action,
    row.targetTable,
    row.targetId ?? "",
    row.reason ?? "",
    jsonText(row.before),
    jsonText(row.after),
  ]);
  return toCsv(headers, body);
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function numberOrNull(value: unknown) {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isInteger(number) ? number : null;
}
