"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { browserAuthCallbackUrl } from "@/lib/auth/redirect";
import { enforceSessionLimit, signOutAndForget } from "@/lib/auth/session-limit";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabase/config";

type AuthState = {
  enabled: boolean;
  ready: boolean;
  email: string | null;
  signInWithGoogle: (locale: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const enabled = isSupabaseConfigured();
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(!enabled);

  useEffect(() => {
    if (!enabled) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let cancel = false;

    const apply = (event: string, session: Session | null) => {
      void (async () => {
        const decision = await enforceSessionLimit({
          storage: window.localStorage,
          hasSession: session != null,
          freshSignIn: event === "SIGNED_IN",
          signOut: () => supabase.auth.signOut(),
        });
        if (cancel) return;
        if (decision.action === "keep" || decision.action === "start") {
          setEmail(session?.user.email ?? null);
        } else {
          setEmail(null);
        }
        setReady(true);
      })();
    };

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      window.setTimeout(() => apply(event, session), 0);
    });
    const timer = window.setInterval(() => {
      void supabase.auth.getSession().then(({ data: current }) => {
        apply("TOKEN_REFRESHED", current.session);
      });
    }, 60_000);

    return () => {
      cancel = true;
      data.subscription.unsubscribe();
      window.clearInterval(timer);
    };
  }, [enabled]);

  const signInWithGoogle = useCallback(async (locale: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: browserAuthCallbackUrl(locale) },
    });
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    await signOutAndForget(window.localStorage, () => supabase?.auth.signOut() ?? Promise.resolve());
    setEmail(null);
  }, []);

  const value = useMemo(
    () => ({ enabled, ready, email, signInWithGoogle, signOut }),
    [enabled, ready, email, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider missing");
  return value;
}
