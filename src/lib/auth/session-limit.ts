/**
 * Supabase begrenzt die Sitzungsdauer nur im Pro-Tarif. Hier gilt clientseitig
 * höchstens sieben Tage ab dem gespeicherten Anmeldezeitpunkt, danach signOut.
 */
export const SESSION_LIMIT_MS = 7 * 24 * 60 * 60 * 1000;
export const SIGNED_IN_AT_KEY = "emporobot-signed-in-at";

export type ClockStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type SessionLimitDecision =
  | { action: "keep"; signedInAt: number }
  | { action: "start"; signedInAt: number }
  | { action: "end" }
  | { action: "clear" };

export function readSignedInAt(storage: Pick<ClockStorage, "getItem">) {
  const raw = storage.getItem(SIGNED_IN_AT_KEY);
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

export function writeSignedInAt(storage: Pick<ClockStorage, "setItem">, at: number) {
  storage.setItem(SIGNED_IN_AT_KEY, String(at));
}

export function clearSignedInAt(storage: Pick<ClockStorage, "removeItem">) {
  storage.removeItem(SIGNED_IN_AT_KEY);
}

export function isSessionExpired(signedInAt: number, now: number) {
  return signedInAt > now || now - signedInAt >= SESSION_LIMIT_MS;
}

/** Abmelden löscht den gespeicherten Anmeldezeitpunkt, bevor die Sitzung beim Anbieter endet. */
export async function signOutAndForget(storage: ClockStorage, signOut: () => Promise<unknown>) {
  clearSignedInAt(storage);
  await signOut();
}

export function decideSessionLimit(input: {
  hasSession: boolean;
  signedInAt: number | null;
  now: number;
  freshSignIn: boolean;
}): SessionLimitDecision {
  if (!input.hasSession) return { action: "clear" };
  if (input.signedInAt == null) {
    if (input.freshSignIn) return { action: "start", signedInAt: input.now };
    return { action: "end" };
  }
  if (isSessionExpired(input.signedInAt, input.now)) return { action: "end" };
  return { action: "keep", signedInAt: input.signedInAt };
}

export async function enforceSessionLimit(deps: {
  storage: ClockStorage;
  hasSession: boolean;
  freshSignIn: boolean;
  now?: number;
  signOut: () => Promise<unknown>;
}): Promise<SessionLimitDecision> {
  const now = deps.now ?? Date.now();
  const decision = decideSessionLimit({
    hasSession: deps.hasSession,
    signedInAt: readSignedInAt(deps.storage),
    now,
    freshSignIn: deps.freshSignIn,
  });
  if (decision.action === "start") writeSignedInAt(deps.storage, decision.signedInAt);
  if (decision.action === "clear" || decision.action === "end") clearSignedInAt(deps.storage);
  if (decision.action === "end") await deps.signOut();
  return decision;
}
