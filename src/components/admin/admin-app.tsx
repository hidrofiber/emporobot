"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/routing";
import { createAdminApi, type AdminApi } from "@/lib/admin/api";
import { buildVisitorModel, sumErrors, type VisitorModel } from "@/lib/admin/analytics";
import { adminCopy, formatCount } from "@/lib/admin/copy";
import { berlinToday, customRange, presetRange, queryWindow, type DateRange, type RangeError, type RangePreset } from "@/lib/admin/dates";
import { readAdminPublicEnv } from "@/lib/admin/env";
import type { AdminPhase } from "@/lib/admin/gate";
import { ADMIN_IDLE_MS, clearAdminIdle, readAdminIdle, touchAdminIdle } from "@/lib/admin/session";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { readThemeChoice, themeDataset } from "@/lib/theme";
import { AdminDashboard } from "./dashboard";
import { LoginPanel } from "./login-panel";
import { AdminShell, type AdminView } from "./shell";

export function AdminApp({ locale }: { locale: Locale }) {
  const copy = adminCopy(locale);
  const configured = readAdminPublicEnv() != null;
  const apiRef = useRef<AdminApi | null>(null);
  const [phase, setPhase] = useState<AdminPhase>(configured ? { kind: "checking" } : { kind: "unconfigured" });
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<AdminView>("overview");
  const [preset, setPreset] = useState<RangePreset>("30");
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [applied, setApplied] = useState<DateRange | null>(null);
  const [rangeError, setRangeError] = useState<RangeError | null>(null);
  const [model, setModel] = useState<VisitorModel | null>(null);
  const [figureStatus, setFigureStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorText, setErrorText] = useState("—");
  const [errorDetail, setErrorDetail] = useState("");
  const [errorAlert, setErrorAlert] = useState(false);
  const [remainingMs, setRemainingMs] = useState(ADMIN_IDLE_MS);
  const theme = useResolvedTheme();

  useEffect(() => {
    if (!configured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const api = createAdminApi(supabase);
    apiRef.current = api;
    let cancel = false;
    void api.readEntry().then((next) => {
      if (!cancel) setPhase(next);
    }).catch(() => {
      if (!cancel) setPhase({ kind: "unreachable" });
    });
    return () => {
      cancel = true;
    };
  }, [configured]);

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
    const windowRange = queryWindow(range, today);
    let cancel = false;
    setFigureStatus("loading");
    setModel(null);
    void Promise.allSettled([
      api.loadDaily(windowRange),
      api.loadFunnels(windowRange),
      api.loadErrors(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    ]).then(([daily, funnels, errors]) => {
      if (cancel) return;
      if (daily.status === "rejected" || funnels.status === "rejected") {
        setFigureStatus("error");
        setErrorText("—");
        setErrorDetail(copy.errorsUnread);
        setErrorAlert(false);
        return;
      }
      const count = errors.status === "fulfilled" ? sumErrors(errors.value) : null;
      setModel(buildVisitorModel({ rows: daily.value, funnels: funnels.value, range, today, locale }));
      setErrorText(count == null ? "—" : formatCount(count, locale));
      setErrorDetail(count == null ? copy.errorsUnread : count === 0 ? copy.errorsNone : copy.errorsSome);
      setErrorAlert(count != null && count > 0);
      setFigureStatus("ready");
    }).catch(() => {
      if (cancel) return;
      setFigureStatus("error");
    });
    return () => {
      cancel = true;
    };
  }, [phase.kind, preset, applied, locale, copy.errorsNone, copy.errorsSome, copy.errorsUnread]);

  const today = berlinToday();
  const range = preset === "custom" ? applied ?? presetRange("30", today) : presetRange(preset, today);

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
      onView={setView}
      onSignOut={() => {
        void signOut(apiRef.current, setPhase, null, setNotice);
      }}
    >
      <AdminDashboard
        copy={copy}
        locale={locale}
        view={view}
        preset={preset}
        rangeFrom={range.from}
        rangeTo={range.to}
        draftFrom={draftFrom}
        draftTo={draftTo}
        rangeError={rangeError}
        model={model}
        figureStatus={figureStatus}
        errorText={errorText}
        errorDetail={errorDetail}
        errorAlert={errorAlert}
        onView={setView}
        onPreset={(next) => {
          setPreset(next);
          if (next !== "custom") setRangeError(null);
        }}
        onDraftFrom={setDraftFrom}
        onDraftTo={setDraftTo}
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
    </AdminShell>
  );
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
