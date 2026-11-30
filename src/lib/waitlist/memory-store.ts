import type { WaitlistDoiStore, WaitlistStatus } from "./doi-store";

type Row = {
  email: string;
  locale: "de" | "en";
  status: WaitlistStatus;
  consentVersion: string;
  consentTextSha256: string;
  consentAt: string;
  confirmTokenHash: string | null;
  confirmTokenExpiresAt: string | null;
  confirmSentAt: string | null;
  confirmedAt: string | null;
  unsubscribeTokenHash: string | null;
  source: string;
};

/** Nur für Tests. Hält Hashes, nie den Klartext der Tokens. */
export function createMemoryWaitlist(): WaitlistDoiStore & { rows(): Row[] } {
  const rows: Row[] = [];

  return {
    rows() {
      return rows.map((row) => ({ ...row }));
    },
    async findByEmail(email) {
      const row = rows.find((item) => item.email === email);
      if (!row) return null;
      return { status: row.status, confirmSentAt: row.confirmSentAt };
    },
    async countSentSince(sinceIso) {
      return rows.filter((row) => row.confirmSentAt != null && row.confirmSentAt >= sinceIso).length;
    },
    async upsertPending(row) {
      const next: Row = { ...row, status: "pending", confirmedAt: null };
      const index = rows.findIndex((item) => item.email === row.email);
      if (index >= 0) rows[index] = next;
      else rows.push(next);
    },
    async clearPendingTokens(email) {
      const row = rows.find((item) => item.email === email);
      if (!row || row.status !== "pending") return;
      row.confirmTokenHash = null;
      row.confirmTokenExpiresAt = null;
      row.confirmSentAt = null;
      row.unsubscribeTokenHash = null;
    },
    async confirmByHash(hash, nowIso) {
      const row = rows.find(
        (item) =>
          item.status === "pending" &&
          item.confirmTokenHash === hash &&
          item.confirmTokenExpiresAt != null &&
          item.confirmTokenExpiresAt > nowIso,
      );
      if (!row) return false;
      row.status = "confirmed";
      row.confirmedAt = nowIso;
      row.confirmTokenHash = null;
      row.confirmTokenExpiresAt = null;
      return true;
    },
    async deleteByUnsubscribeHash(hash) {
      if (!hash) return false;
      const index = rows.findIndex((item) => item.unsubscribeTokenHash === hash);
      if (index < 0) return false;
      rows.splice(index, 1);
      return true;
    },
  };
}
