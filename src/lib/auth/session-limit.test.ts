import { afterEach, expect, test, vi } from "vitest";
import {
  SESSION_LIMIT_MS,
  SIGNED_IN_AT_KEY,
  type ClockStorage,
  enforceSessionLimit,
  readSignedInAt,
  signOutAndForget,
} from "./session-limit";

function memoryStorage(): ClockStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

test("a fresh sign-in lasts seven days and then signs out", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"));
  const storage = memoryStorage();
  const signOut = vi.fn(async () => undefined);

  const started = await enforceSessionLimit({
    storage,
    hasSession: true,
    freshSignIn: true,
    signOut,
  });
  expect(started).toEqual({ action: "start", signedInAt: Date.now() });
  expect(storage.getItem(SIGNED_IN_AT_KEY)).toBe(String(Date.parse("2026-06-01T00:00:00.000Z")));
  expect(signOut).not.toHaveBeenCalled();

  vi.advanceTimersByTime(SESSION_LIMIT_MS - 1);
  const still = await enforceSessionLimit({
    storage,
    hasSession: true,
    freshSignIn: false,
    signOut,
  });
  expect(still.action).toBe("keep");
  expect(signOut).not.toHaveBeenCalled();

  vi.advanceTimersByTime(1);
  const ended = await enforceSessionLimit({
    storage,
    hasSession: true,
    freshSignIn: false,
    signOut,
  });
  expect(ended.action).toBe("end");
  expect(signOut).toHaveBeenCalledOnce();
  expect(readSignedInAt(storage)).toBeNull();
});

test("signing in again does not extend the seven-day window", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"));
  const storage = memoryStorage();
  const signOut = vi.fn(async () => undefined);
  await enforceSessionLimit({ storage, hasSession: true, freshSignIn: true, signOut });
  const startedAt = readSignedInAt(storage);

  vi.advanceTimersByTime(3 * 24 * 60 * 60 * 1000);
  const again = await enforceSessionLimit({
    storage,
    hasSession: true,
    freshSignIn: true,
    signOut,
  });
  expect(again).toEqual({ action: "keep", signedInAt: startedAt });
  expect(readSignedInAt(storage)).toBe(startedAt);

  vi.advanceTimersByTime(4 * 24 * 60 * 60 * 1000);
  const ended = await enforceSessionLimit({
    storage,
    hasSession: true,
    freshSignIn: false,
    signOut,
  });
  expect(ended.action).toBe("end");
  expect(signOut).toHaveBeenCalledOnce();
});

test("a future, NaN or text sign-in time ends the session", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"));
  for (const raw of [String(Date.now() + 1), "NaN", "not-a-time"]) {
    const storage = memoryStorage();
    storage.setItem(SIGNED_IN_AT_KEY, raw);
    const signOut = vi.fn(async () => undefined);
    const decision = await enforceSessionLimit({
      storage,
      hasSession: true,
      freshSignIn: false,
      signOut,
    });
    expect(decision.action, raw).toBe("end");
    expect(signOut, raw).toHaveBeenCalledOnce();
    expect(storage.getItem(SIGNED_IN_AT_KEY), raw).toBeNull();
  }
});

test("signing out removes the stored sign-in time", async () => {
  const storage = memoryStorage();
  storage.setItem(SIGNED_IN_AT_KEY, "1717200000000");
  const signOut = vi.fn(async () => undefined);
  await signOutAndForget(storage, signOut);
  expect(storage.getItem(SIGNED_IN_AT_KEY)).toBeNull();
  expect(signOut).toHaveBeenCalledOnce();
});

test("a restored session without a stored sign-in time is ended", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-08T00:00:00.000Z"));
  const storage = memoryStorage();
  const signOut = vi.fn(async () => undefined);
  const decision = await enforceSessionLimit({
    storage,
    hasSession: true,
    freshSignIn: false,
    signOut,
  });
  expect(decision.action).toBe("end");
  expect(signOut).toHaveBeenCalledOnce();
});
