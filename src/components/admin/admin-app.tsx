"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/routing";
import { createAdminApi, type AdminApi } from "@/lib/admin/api";
import { buildVisitorModel, type DailyRow, type FunnelRow, type VisitorModel } from "@/lib/admin/analytics";
import { buildAnalyticsSuite, type EventDailyRow, type LiveSnapshot, type PathEventRow, type SearchDailyRow, type SuiteModel } from "@/lib/admin/analytics-suite";
import { adminCopy, formatExact } from "@/lib/admin/copy";
import { berlinToday, customRange, presetRange, queryWindow, type DateRange, type RangeError, type RangePreset } from "@/lib/admin/dates";
import { readAdminPublicEnv } from "@/lib/admin/env";
import type { AdminPhase } from "@/lib/admin/gate";
import { clearAuthLink, hasAuthLinkArtifacts, parseAuthLink } from "@/lib/admin/onboarding";
import { ADMIN_IDLE_MS, clearAdminIdle, readAdminIdle, touchAdminIdle } from "@/lib/admin/session";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { readThemeChoice, themeDataset } from "@/lib/theme";
import { actionError, type AdminOps } from "@/lib/admin/ops";
import { opsCopy } from "@/lib/admin/ops-copy";
import { openErrorsSince, openFatalCount, type ActorRef, type AuditRow, type ErrorRow } from "@/lib/admin/protocol";
import { protocolCopy } from "@/lib/admin/protocol-copy";
import { AdminDashboard } from "./dashboard";
import { ListingsPanel } from "./listings-panel";
import { LoginPanel } from "./login-panel";
import { ReportsPanel } from "./reports-panel";
import { ProtocolPanel, type ProtocolPane } from "./protocol-panel";
import { AdminShell, type AdminView } from "./shell";
import { UsersPanel } from "./users-panel";
import { WaitlistPanel } from "./waitlist-panel";

export function AdminApp({ locale }: { locale: Locale }) {
  const copy = adminCopy(locale);
  const configured = readAdminPublicEnv() != null;
  const apiRef = useRef<AdminApi | null>(null);
  const enrolling = useRef(false);
  const [phase, setPhase] = useState<AdminPhase>(configured ? { kind: "checking" } : { kind: "unconfigured" });
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<AdminView>("overview");
  const [protocolPane, setProtocolPane] = useState<ProtocolPane>("audit");
  const [preset, setPreset] = useState<RangePreset>("30");
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [applied, setApplied] = useState<DateRange | null>(null);
  const [rangeError, setRangeError] = useState<RangeError | null>(null);
  const [model, setModel] = useState<VisitorModel | null>(null);
  const [bundle, setBundle] = useState<{
    daily: DailyRow[];
    funnels: FunnelRow[];
    events: EventDailyRow[];
    searches: SearchDailyRow[];
    paths: PathEventRow[];
    range: DateRange;
    preset: RangePreset;
    today: string;
  } | null>(null);
  const [live, setLive] = useState<LiveSnapshot | null>(null);
  const [compare, setCompare] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [figureReload, setFigureReload] = useState(0);
  const [figureStatus, setFigureStatus] = useState<"loading" | "ready" | "error">("loading");
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);
  const [errorRows, setErrorRows] = useState<ErrorRow[]>([]);
  const [auditStatus, setAuditStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorStatus, setErrorStatus] = useState<"loading" | "ready" | "error">("loading");
  const [open24, setOpen24] = useState<number | null>(null);
  const [fatal, setFatal] = useState<number | null>(null);
  const [logBusy, setLogBusy] = useState(false);
  const [logNote, setLogNote] = useState<string | null>(null);
  const [logReload, setLogReload] = useState(0);
  const [ops, setOps] = useState<AdminOps | null>(null);
  const [opsStatus, setOpsStatus] = useState<"loading" | "ready" | "error">("loading");
  const [opsBusy, setOpsBusy] = useState(false);
  const [opsNote, setOpsNote] = useState<string | null>(null);
  const [opsReload, setOpsReload] = useState(0);
  const [remainingMs, setRemainingMs] = useState(ADMIN_IDLE_MS);
  const theme = useResolvedTheme();

  useEffect(() => {
    // Auch ohne Konfiguration und bei unvollständigem Hash: Tokens sofort aus Adresse und History.
    const href = window.location.href;
    const link = parseAuthLink(href);
    if (hasAuthLinkArtifacts(href)) clearAuthLink(window.history, href);
    if (!configured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const api = createAdminApi(supabase);
    apiRef.current = api;
    let cancel = false;
    const task = link.kind === "none" ? api.readEntry() : api.consumeLink(link);
    void task.then((next) => {
      if (!cancel) setPhase(next);
    }).catch(() => {
      if (!cancel) setPhase({ kind: "unreachable" });
    });
    return () => {
      cancel = true;
    };
  }, [configured]);

  useEffect(() => {
    if (phase.kind !== "needs-enroll") {
      enrolling.current = false;
      return;
    }
    const api = apiRef.current;
    if (!api || enrolling.current) return;
    enrolling.current = true;
    setPending(true);
    void api.beginEnroll().then((next) => {
      setPhase((current) => (current.kind === "needs-enroll" ? next : current));
    }).catch(() => {
      setPhase((current) => (current.kind === "needs-enroll" ? { kind: "unreachable" } : current));
    }).finally(() => {
      setPending(false);
    });
  }, [phase]);

  useEffect(() => {
    if (phase.kind !== "ready") return;
    const storage = idleStorage();
    const tick = () => {
      const idle = readAdminIdle(storage, Date.now());
      if (idle.expired) {
        void signOut(apiRef.current, setPhase, copy.sessionEnded, setNotice);
        return;
      }
      setRemainingMs(idle.remaining);
    };
    tick();
    const onActivity = () => {
      touchAdminIdle(storage, Date.now());
      setRemainingMs(ADMIN_IDLE_MS);
    };
    const events = ["pointerdown", "keydown"] as const;
    for (const event of events) window.addEventListener(event, onActivity);
    const timer = window.setInterval(tick, 15_000);
    return () => {
      for (const event of events) window.removeEventListener(event, onActivity);
      window.clearInterval(timer);
    };
  }, [phase.kind, copy.sessionEnded]);

  useEffect(() => {
    if (phase.kind !== "ready") return;
    const api = apiRef.current;
    if (!api) return;
    const today = berlinToday();
    const range = preset === "custom" ? applied ?? presetRange("30", today) : presetRange(preset, today);
    const windowRange = queryWindow(range, today, preset);
    let cancel = false;
    setFigureStatus((current) => (current === "ready" ? "ready" : "loading"));
    void Promise.all([
      api.loadDaily(windowRange),
      api.loadFunnels(windowRange),
      api.loadEventDaily(windowRange),
      api.loadSearchDaily(windowRange),
      api.loadPathDaily(windowRange),
    ]).then(([daily, funnels, events, searches, paths]) => {
      if (cancel) return;
      setBundle({ daily, funnels, events, searches, paths, range, preset, today });
      setModel(buildVisitorModel({ rows: daily, funnels, range, today, locale }));
      setFigureStatus("ready");
    }).catch(() => {
      if (cancel) return;
      setFigureStatus((current) => (current === "ready" ? "ready" : "error"));
    });
    return () => {
      cancel = true;
    };
  }, [phase.kind, preset, applied, locale, figureReload]);

  useEffect(() => {
    if (phase.kind !== "ready") return;
    const api = apiRef.current;
    if (!api) return;
    let cancel = false;
    const load = () => {
      if (document.hidden) return;
      void api.loadLive().then((next) => {
        if (!cancel) setLive(next);
      }).catch(() => {
        if (!cancel) setLive(null);
      });
    };
    load();
    const timer = window.setInterval(load, 60_000);
    const onVisible = () => {
      if (!document.hidden) load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancel = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase.kind, figureReload]);

  useEffect(() => {
    if (phase.kind !== "ready") return;
    const api = apiRef.current;
    if (!api) return;
    let cancel = false;
    setAuditStatus("loading");
    setErrorStatus("loading");
    setOpen24(null);
    setFatal(null);
    void Promise.allSettled([api.loadAudit(), api.loadErrorLog()]).then(([audit, errors]) => {
      if (cancel) return;
      const loaded = errors.status === "fulfilled" ? errors.value : [];
      const now = Date.now();
      setAuditRows(audit.status === "fulfilled" ? audit.value : []);
      setErrorRows(loaded);
      setAuditStatus(audit.status === "fulfilled" ? "ready" : "error");
      setErrorStatus(errors.status === "fulfilled" ? "ready" : "error");
      setOpen24(errors.status === "fulfilled" ? openErrorsSince(loaded, now - 24 * 60 * 60 * 1000) : null);
      setFatal(errors.status === "fulfilled" ? openFatalCount(loaded) : null);
    }).catch(() => {
      if (cancel) return;
      setAuditRows([]);
      setErrorRows([]);
      setAuditStatus("error");
      setErrorStatus("error");
      setOpen24(null);
      setFatal(null);
    });
    return () => {
      cancel = true;
    };
  }, [phase.kind, logReload]);

  useEffect(() => {
    if (phase.kind !== "ready") return;
    const api = apiRef.current;
    if (!api) return;
    let cancel = false;
    setOpsStatus("loading");
    void api.loadOps().then((next) => {
      if (cancel) return;
      setOps(next);
      setOpsStatus("ready");
    }).catch(() => {
      if (cancel) return;
      setOps(null);
      setOpsStatus("error");
    });
    return () => {
      cancel = true;
    };
  }, [phase.kind, opsReload]);

  const today = berlinToday();
  const range = preset === "custom" ? applied ?? presetRange("30", today) : presetRange(preset, today);
  const suite: SuiteModel | null = useMemo(() => {
    if (!bundle) return null;
    return buildAnalyticsSuite({
      rows: bundle.daily,
      funnels: bundle.funnels,
      events: bundle.events,
      searches: bundle.searches,
      paths: bundle.paths,
      range: bundle.range,
      preset: bundle.preset,
      today: bundle.today,
      locale,
      compare,
      inquiryAt: ops?.inquiryAt ?? [],
      titles: ops?.titles ?? {},
      lastSeen: live?.lastSeen ?? {},
    });
  }, [bundle, locale, compare, ops, live]);

  const run = async (task: () => Promise<AdminPhase>) => {
    setPending(true);
    try {
      setPhase(await task());
    } catch {
      setPhase({ kind: "unreachable" });
    } finally {
      setPending(false);
    }
  };

  if (phase.kind !== "ready") {
    return (
      <div className="admin-app">
        <LoginPanel
          copy={copy}
          phase={phase}
          notice={notice}
          pending={pending}
          onPassword={(email, password) => {
            const api = apiRef.current;
            if (!api || !email.trim() || !password) {
              setPhase({ kind: "password-error", email: email.trim() });
              return;
            }
            setNotice(null);
            void run(() => api.signIn(email, password));
          }}
          onCode={(code) => {
            const api = apiRef.current;
            if (phase.kind !== "totp" || !api) return;
            if (!/^\d{6}$/.test(code)) {
              setPhase({ ...phase, invalid: true });
              return;
            }
            void run(() => api.verifyCode(phase.factorId, code, phase.email));
          }}
          onSetPassword={(password, confirmation) => {
            const api = apiRef.current;
            if (!api) return;
            void run(() => api.setPassword(password, confirmation));
          }}
          onEnrollCode={(code) => {
            const api = apiRef.current;
            if (phase.kind !== "enroll-2fa" || !api) return;
            if (!/^\d{6}$/.test(code)) {
              setPhase({ ...phase, invalid: true });
              return;
            }
            void run(() => api.confirmEnroll(phase.factorId, code, phase.email, phase.qrCode, phase.secret));
          }}
          onOtherAccount={() => {
            setNotice(null);
            void signOut(apiRef.current, setPhase, null, setNotice);
          }}
          onSignOut={() => {
            setNotice(null);
            void signOut(apiRef.current, setPhase, null, setNotice);
          }}
        />
      </div>
    );
  }

  return (
    <AdminShell
      locale={locale}
      copy={copy}
      email={phase.email}
      role={phase.role}
      remainingMs={remainingMs}
      view={view}
      theme={theme}
      counts={{ listings: ops?.counts.inReview ?? 0, reports: ops?.counts.openReports ?? 0 }}
      onView={(next) => {
        if (next === "audit") setProtocolPane("audit");
        setView(next);
      }}
      onSignOut={() => {
        void signOut(apiRef.current, setPhase, null, setNotice);
      }}
    >
      {view === "audit" ? (
        <ProtocolPanel
          copy={protocolCopy(locale)}
          locale={locale}
          pane={protocolPane}
          onPane={setProtocolPane}
          audit={auditRows}
          errors={errorRows}
          auditStatus={auditStatus}
          errorStatus={errorStatus}
          actors={actorRefs(ops)}
          busy={logBusy}
          notice={logNote}
          onResolve={async (id, resolved, note) => {
            const api = apiRef.current;
            if (!api) throw new Error("admin-action-failed");
            setLogBusy(true);
            setLogNote(null);
            try {
              await api.call("admin_resolve_error", { p_id: id, p_resolved: resolved, p_note: note });
              setLogNote(protocolCopy(locale).saved);
              setLogReload((value) => value + 1);
            } finally {
              setLogBusy(false);
            }
          }}
        />
      ) : view === "users" || view === "listings" || view === "reports" || view === "waitlist" ? (
        <OpsArea
          locale={locale}
          view={view}
          ops={ops}
          status={opsStatus}
          busy={opsBusy}
          notice={opsNote}
          userId={phase.userId}
          onRun={async (fn, args) => {
            const api = apiRef.current;
            if (!api) throw new Error("admin-action-failed");
            setOpsBusy(true);
            try {
              const result = await api.call(fn, args);
              setOpsNote(opsCopy(locale).saved);
              setOpsReload((value) => value + 1);
              return result;
            } catch (caught) {
              const code = actionError(caught instanceof Error ? caught.message : "");
              const text = opsCopy(locale);
              setOpsNote(code === "self" ? text.selfLockout : code === "last" ? text.lastOwner : code === "early" ? text.tooEarly : text.failed);
              throw caught;
            } finally {
              setOpsBusy(false);
            }
          }}
        />
      ) : (
      <AdminDashboard
        copy={copy}
        locale={locale}
        view={view}
        preset={preset}
        rangeFrom={suite?.range.from ?? range.from}
        rangeTo={suite?.range.to ?? range.to}
        draftFrom={draftFrom}
        draftTo={draftTo}
        rangeError={rangeError}
        model={model}
        figureStatus={figureStatus}
        errorText={open24 == null ? "—" : formatExact(open24, locale)}
        errorDetail={open24 == null ? (errorStatus === "error" ? copy.errorsUnread : copy.loadingFigures) : open24 === 0 ? copy.errorsNone : copy.errorsSome}
        errorAlert={open24 != null && open24 > 0}
        systemText={fatal == null ? "—" : formatExact(fatal, locale)}
        systemDetail={fatal == null ? (errorStatus === "error" ? copy.errorsUnread : copy.loadingFigures) : fatal === 0 ? copy.systemOk : copy.systemFatal}
        systemAlert={fatal != null && fatal > 0}
        counts={ops?.counts ?? null}
        countsStatus={opsStatus}
        onOpenLog={() => {
          setProtocolPane("errors");
          setView("audit");
        }}
        onView={setView}
        onPreset={(next) => {
          setPreset(next);
          if (next !== "custom") setRangeError(null);
        }}
        onDraftFrom={setDraftFrom}
        onDraftTo={setDraftTo}
        suite={suite}
        live={live}
        compare={compare}
        refreshing={refreshing}
        onCompare={() => setCompare((value) => !value)}
        onRefresh={() => {
          const api = apiRef.current;
          if (!api || refreshing) return;
          setRefreshing(true);
          void api.call("admin_analytics_refresh", {}).then(() => {
            setFigureReload((value) => value + 1);
          }).catch(() => {
            setFigureStatus((current) => (current === "ready" ? "ready" : "error"));
          }).finally(() => {
            setRefreshing(false);
          });
        }}
        onOpenAnalysis={() => {
          setPreset("7");
          setView("visitors");
        }}
        onApplyRange={() => {
          const result = customRange(draftFrom, draftTo, berlinToday());
          if ("error" in result) {
            setRangeError(result.error);
            return;
          }
          setRangeError(null);
          setApplied(result.range);
          setPreset("custom");
        }}
      />
      )}
    </AdminShell>
  );
}

function actorRefs(ops: AdminOps | null): ActorRef[] {
  return (ops?.accounts ?? []).map((account) => ({
    id: account.id,
    name: account.displayName,
    owner: account.roles.includes("owner"),
  }));
}

function OpsArea({
  locale,
  view,
  ops,
  status,
  busy,
  notice,
  userId,
  onRun,
}: {
  locale: Locale;
  view: AdminView;
  ops: AdminOps | null;
  status: "loading" | "ready" | "error";
  busy: boolean;
  notice: string | null;
  userId: string | null;
  onRun: (fn: string, args: Record<string, unknown>) => Promise<unknown>;
}) {
  const copy = opsCopy(locale);
  if (status === "loading") return <p className="status-line" role="status">{copy.loading}</p>;
  if (status === "error" || !ops) {
    return (
      <div className="empty shape-card">
        <h2>{copy.unread}</h2>
      </div>
    );
  }
  if (view === "users") return <UsersPanel copy={copy} locale={locale} ops={ops} userId={userId} busy={busy} notice={notice} onRun={onRun} />;
  if (view === "listings") return <ListingsPanel copy={copy} locale={locale} ops={ops} busy={busy} notice={notice} onRun={onRun} />;
  if (view === "reports") return <ReportsPanel copy={copy} locale={locale} ops={ops} busy={busy} notice={notice} onRun={onRun} />;
  return <WaitlistPanel copy={copy} locale={locale} ops={ops} userId={userId} busy={busy} notice={notice} onRun={onRun} />;
}

async function signOut(
  api: AdminApi | null,
  setPhase: (phase: AdminPhase) => void,
  notice: string | null,
  setNotice: (notice: string | null) => void,
) {
  clearAdminIdle(idleStorage());
  try {
    await api?.signOut();
  } catch {
    // Die lokale Sitzungsanzeige endet auch, wenn der Anbieter nicht antwortet.
  }
  setNotice(notice);
  setPhase({ kind: "signed-out", notice: notice ? "session" : null });
}

function idleStorage() {
  return window.sessionStorage;
}

function useResolvedTheme(): "light" | "dark" {
  return useSyncExternalStore(subscribeTheme, themeSnapshot, () => "dark");
}

function subscribeTheme(onStoreChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: light)");
  media.addEventListener("change", onStoreChange);
  window.addEventListener("storage", onStoreChange);
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => {
    media.removeEventListener("change", onStoreChange);
    window.removeEventListener("storage", onStoreChange);
    observer.disconnect();
  };
}

function themeSnapshot(): "light" | "dark" {
  const choice = themeDataset(readThemeChoice());
  if (choice) return choice;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}
