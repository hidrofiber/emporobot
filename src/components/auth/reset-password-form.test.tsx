/**
 * @vitest-environment jsdom
 */
import { createElement, type ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { ResetPasswordForm } from "./reset-password-form";

const { auth, supabase, getSupabaseBrowserClient } = vi.hoisted(() => {
  const auth = {
    enabled: true,
    ready: true,
    email: null as string | null,
    name: null as string | null,
    signInWithGoogle: vi.fn(async () => undefined),
    signOut: vi.fn(async () => undefined),
  };
  const supabase = {
    auth: {
      exchangeCodeForSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      setSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      getSession: vi.fn(async () => ({ data: { session: null } })),
      updateUser: vi.fn(async () => ({ data: { user: null }, error: null })),
      signOut: vi.fn(async () => ({ error: null })),
    },
  };
  const getSupabaseBrowserClient = vi.fn(() => (auth.enabled ? supabase : null));
  return { auth, supabase, getSupabaseBrowserClient };
});

vi.mock("@/components/auth-provider", () => ({
  useAuth: () => auth,
}));

vi.mock("@/lib/supabase/browser", () => ({
  getSupabaseBrowserClient: () => getSupabaseBrowserClient(),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "de",
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children?: ReactNode }) => createElement("a", { href }, children),
}));

let root: Root | null = null;

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.innerHTML = "";
  auth.enabled = true;
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/de/passwort-zuruecksetzen/");
  supabase.auth.exchangeCodeForSession.mockClear();
  supabase.auth.setSession.mockClear();
  getSupabaseBrowserClient.mockClear();
});

function renderForm() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root?.render(createElement(ResetPasswordForm));
  });
}

test("a configured reset reads the pkce code before the address is cleaned", () => {
  window.history.replaceState(null, "", "/de/passwort-zuruecksetzen/?code=pkce-live&keep=1");
  renderForm();
  expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith("pkce-live");
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
  expect(window.location.pathname).toBe("/de/passwort-zuruecksetzen/");
  expect(window.location.search).toBe("?keep=1");
  expect(window.location.href).not.toContain("pkce-live");
});

test("a configured reset reads the recovery hash before the address is cleaned", () => {
  window.history.replaceState(
    null,
    "",
    "/de/passwort-zuruecksetzen/#access_token=tok-live&refresh_token=ref-live&type=recovery",
  );
  renderForm();
  expect(supabase.auth.setSession).toHaveBeenCalledWith({
    access_token: "tok-live",
    refresh_token: "ref-live",
  });
  expect(supabase.auth.exchangeCodeForSession).not.toHaveBeenCalled();
  expect(window.location.hash).toBe("");
  expect(window.location.href).not.toContain("tok-live");
  expect(window.location.href).not.toContain("ref-live");
});

test("an unconfigured reset cleans the address and does not call supabase", () => {
  auth.enabled = false;
  window.history.replaceState(null, "", "/de/passwort-zuruecksetzen/?code=pkce-off&token_hash=hidden#access_token=tok-off");
  renderForm();
  expect(getSupabaseBrowserClient).not.toHaveBeenCalled();
  expect(supabase.auth.exchangeCodeForSession).not.toHaveBeenCalled();
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain("unavailable");
  expect(window.location.search).toBe("");
  expect(window.location.hash).toBe("");
  expect(window.location.href).not.toContain("pkce-off");
  expect(window.location.href).not.toContain("tok-off");
  expect(window.location.href).not.toContain("hidden");
});
