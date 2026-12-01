/** Inaktivität, nicht die sieben Tage der öffentlichen Sitzung. */
export const ADMIN_IDLE_MS = 30 * 60 * 1000;

export const ADMIN_IDLE_KEY = "emporobot-admin-idle-at";

type IdleStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function readAdminIdle(storage: IdleStorage, now: number) {
  const raw = Number(storage.getItem(ADMIN_IDLE_KEY));
  const stamp = Number.isFinite(raw) && raw > 0 && raw <= now ? raw : now;
  if (stamp === now) storage.setItem(ADMIN_IDLE_KEY, String(now));
  const remaining = ADMIN_IDLE_MS - (now - stamp);
  return { remaining, expired: remaining <= 0 };
}

export function touchAdminIdle(storage: IdleStorage, now: number) {
  storage.setItem(ADMIN_IDLE_KEY, String(now));
}

export function clearAdminIdle(storage: IdleStorage) {
  storage.removeItem(ADMIN_IDLE_KEY);
}

export function formatIdleRemaining(remainingMs: number, locale: "de" | "en") {
  const minutes = Math.max(0, Math.ceil(remainingMs / 60_000));
  if (locale === "de") return minutes === 1 ? "noch 1 Minute" : `noch ${minutes} Minuten`;
  return minutes === 1 ? "1 minute left" : `${minutes} minutes left`;
}
