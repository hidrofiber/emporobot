"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { mapTraderNotice, type TraderNotice } from "@/lib/traders/fields";
import { SellerNotice } from "./seller-notice";

export type TraderNoticePhase = "loading" | "error" | "ready";

/**
 * Dieselbe öffentliche RPC wie die Live-Seite. Clientseitig, damit ein Fehler
 * der Händlerangaben den IONOS-Build nicht abbricht und die Angaben ohne
 * neuen Export nachziehen. Nur der anon-Key des Browser-Clients.
 */
export function TraderNoticeLoader({
  locale,
  listingId,
  dealer,
}: {
  locale: Locale;
  listingId: string;
  dealer: boolean;
}) {
  const [phase, setPhase] = useState<TraderNoticePhase>(dealer ? "loading" : "ready");
  const [notice, setNotice] = useState<TraderNotice | null>(null);

  useEffect(() => {
    if (!dealer) return;
    let cancel = false;
    const supabase = getSupabaseBrowserClient();
    const finish = (next: TraderNotice | null, failed: boolean) => {
      if (cancel) return;
      setNotice(next);
      setPhase(failed ? "error" : "ready");
    };
    if (!supabase) {
      void Promise.resolve().then(() => finish(null, true));
      return () => {
        cancel = true;
      };
    }
    void supabase.rpc("get_public_trader_notice", { p_listing_id: listingId }).then((response) => {
      if (response.error) {
        finish(null, true);
        return;
      }
      const row = Array.isArray(response.data) ? response.data[0] : response.data;
      finish(mapTraderNotice(row), false);
    });
    return () => {
      cancel = true;
    };
  }, [dealer, listingId]);

  if (!dealer) return null;
  return <TraderNoticeState locale={locale} phase={phase} notice={notice} />;
}

export function TraderNoticeState({
  locale,
  phase,
  notice,
}: {
  locale: Locale;
  phase: TraderNoticePhase;
  notice: TraderNotice | null;
}) {
  if (phase === "loading") {
    return <p className="price-hint">{locale === "de" ? "Händlerangaben werden geladen." : "Loading seller details."}</p>;
  }
  if (phase === "error") {
    return (
      <p className="price-hint" role="alert">
        {locale === "de" ? "Die Händlerangaben konnten nicht geladen werden." : "The seller details could not be loaded."}
      </p>
    );
  }
  if (!notice) return null;
  return <SellerNotice locale={locale} notice={notice} />;
}
