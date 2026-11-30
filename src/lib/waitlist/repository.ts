import type { ServiceConfig } from "../analytics/service-role";
import type { PendingSignup, WaitlistDoiStore, WaitlistLookup, WaitlistStatus } from "./doi-store";

export function createWaitlistRepository(config: ServiceConfig): WaitlistDoiStore {
  return {
    async findByEmail(email) {
      const url = table(config);
      url.searchParams.set("select", "status,confirm_sent_at");
      url.searchParams.set("email", `eq.${email}`);
      url.searchParams.set("limit", "1");
      const rows = await requestJson(config, url, { method: "GET" });
      const row = rows[0];
      if (!row) return null;
      return toLookup(row);
    },
    async countSentSince(sinceIso) {
      const url = table(config);
      url.searchParams.set("select", "email");
      url.searchParams.set("confirm_sent_at", `gte.${sinceIso}`);
      url.searchParams.set("limit", "51");
      const rows = await requestJson(config, url, { method: "GET" });
      return rows.length;
    },
    async upsertPending(row) {
      const url = table(config);
      url.searchParams.set("on_conflict", "email");
      await requestJson(config, url, {
        method: "POST",
        body: JSON.stringify(pendingBody(row)),
        prefer: "resolution=merge-duplicates,return=minimal",
      });
    },
    async clearPendingTokens(email) {
      const url = table(config);
      url.searchParams.set("email", `eq.${email}`);
      await requestJson(config, url, {
        method: "PATCH",
        body: JSON.stringify({
          confirm_token_hash: null,
          confirm_token_expires_at: null,
          confirm_sent_at: null,
          unsubscribe_token_hash: null,
        }),
        prefer: "return=minimal",
      });
    },
    async confirmByHash(hash, nowIso) {
      const url = table(config);
      url.searchParams.set("confirm_token_hash", `eq.${hash}`);
      url.searchParams.set("status", "eq.pending");
      url.searchParams.set("confirm_token_expires_at", `gt.${nowIso}`);
      const rows = await requestJson(config, url, {
        method: "PATCH",
        body: JSON.stringify({
          status: "confirmed",
          confirmed_at: nowIso,
          confirm_token_hash: null,
          confirm_token_expires_at: null,
        }),
        prefer: "return=representation",
      });
      return rows.length === 1;
    },
    async deleteByUnsubscribeHash(hash) {
      const url = table(config);
      url.searchParams.set("unsubscribe_token_hash", `eq.${hash}`);
      const rows = await requestJson(config, url, {
        method: "DELETE",
        prefer: "return=representation",
      });
      return rows.length === 1;
    },
  };
}

function pendingBody(row: PendingSignup) {
  return {
    email: row.email,
    locale: row.locale,
    status: "pending",
    consent_version: row.consentVersion,
    consent_text_sha256: row.consentTextSha256,
    consent_at: row.consentAt,
    confirm_token_hash: row.confirmTokenHash,
    confirm_token_expires_at: row.confirmTokenExpiresAt,
    confirm_sent_at: row.confirmSentAt,
    confirmed_at: null,
    unsubscribe_token_hash: row.unsubscribeTokenHash,
    unsubscribed_at: null,
    source: row.source,
  };
}

function toLookup(row: Record<string, unknown>): WaitlistLookup {
  const status = row.status;
  if (status !== "pending" && status !== "confirmed" && status !== "unsubscribed") {
    throw new Error("db_failed");
  }
  const sent = row.confirm_sent_at;
  return {
    status: status as WaitlistStatus,
    confirmSentAt: typeof sent === "string" ? sent : null,
  };
}

function table(config: ServiceConfig) {
  return new URL(`${config.url.replace(/\/$/, "")}/rest/v1/waitlist`);
}

async function requestJson(
  config: ServiceConfig,
  url: URL,
  init: { method: string; body?: string; prefer?: string },
): Promise<Record<string, unknown>[]> {
  const headers = new Headers({
    accept: "application/json",
    apikey: config.serviceRoleKey,
    authorization: `Bearer ${config.serviceRoleKey}`,
  });
  if (init.body) headers.set("content-type", "application/json");
  if (init.prefer) headers.set("prefer", init.prefer);
  const response = await (config.fetchImpl ?? fetch)(url, {
    method: init.method,
    headers,
    body: init.body,
    cache: "no-store",
  });
  if (!response.ok) throw new Error("db_failed");
  if (init.prefer?.includes("return=minimal")) return [];
  const payload = (await response.json()) as unknown;
  if (!Array.isArray(payload)) throw new Error("db_failed");
  return payload.filter((row): row is Record<string, unknown> => !!row && typeof row === "object");
}
