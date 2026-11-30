export type WaitlistStatus = "pending" | "confirmed" | "unsubscribed";

export type WaitlistLookup = {
  status: WaitlistStatus;
  confirmSentAt: string | null;
};

export type PendingSignup = {
  email: string;
  locale: "de" | "en";
  consentVersion: string;
  consentTextSha256: string;
  consentAt: string;
  confirmTokenHash: string;
  confirmTokenExpiresAt: string;
  confirmSentAt: string;
  unsubscribeTokenHash: string;
  source: string;
};

export type WaitlistDoiStore = {
  findByEmail(email: string): Promise<WaitlistLookup | null>;
  countSentSince(sinceIso: string): Promise<number>;
  upsertPending(row: PendingSignup): Promise<void>;
  clearPendingTokens(email: string): Promise<void>;
  confirmByHash(hash: string, nowIso: string): Promise<boolean>;
  deleteByUnsubscribeHash(hash: string): Promise<boolean>;
};
