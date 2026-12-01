import type { AdminRole } from "./copy";

export type AssuranceLevel = "aal1" | "aal2" | null;

/** Feste Texte, nie die Rohmeldung des Anbieters (die kann eine Adresse enthalten). */
export function classifyAuthFailure(error: { status?: number; message?: string } | null): "password" | "unreachable" {
  if (!error) return "password";
  const message = error.message ?? "";
  if (error.status === 0 || /failed to fetch|network|load failed|fetch/i.test(message)) return "unreachable";
  return "password";
}

export type EntrySnapshot = {
  signedIn: boolean;
  email: string | null;
  assurance: AssuranceLevel;
  assuranceError: boolean;
  factorId: string | null;
  factorError: boolean;
  /** Eigene Zeile in user_roles, bei aal1 lesbar. none = kein owner/admin. */
  staff: "owner" | "admin" | "none";
  staffError: boolean;
  isAdmin: boolean | null;
  adminError: boolean;
  isOwner: boolean;
  userId: string | null;
};

export type PasswordSetupError = "short" | "mismatch" | "failed";

export type AdminPhase =
  | { kind: "unconfigured" }
  | { kind: "checking" }
  | { kind: "signed-out"; notice: "session" | null }
  | { kind: "password-error"; email: string }
  | { kind: "unreachable" }
  | { kind: "link-error" }
  | { kind: "set-password"; email: string | null; error: PasswordSetupError | null }
  | { kind: "needs-enroll"; email: string | null }
  | { kind: "enroll-2fa"; email: string | null; factorId: string; qrCode: string; secret: string; invalid: boolean }
  | { kind: "totp"; email: string | null; factorId: string; invalid: boolean }
  | { kind: "missing-2fa"; email: string | null }
  | { kind: "not-admin"; email: string | null }
  | { kind: "ready"; email: string | null; role: AdminRole; userId: string | null };

/** Ohne aal2 oder ohne Admin-Rolle bleibt der Bereich leer. */
export function phaseFromEntry(snapshot: EntrySnapshot): AdminPhase {
  if (!snapshot.signedIn) return { kind: "signed-out", notice: null };
  if (snapshot.assuranceError) return { kind: "unreachable" };
  if (snapshot.assurance !== "aal2") {
    if (snapshot.staffError || snapshot.factorError) return { kind: "unreachable" };
    if (snapshot.staff !== "owner" && snapshot.staff !== "admin") return { kind: "not-admin", email: snapshot.email };
    if (!snapshot.factorId) return { kind: "needs-enroll", email: snapshot.email };
    return { kind: "totp", email: snapshot.email, factorId: snapshot.factorId, invalid: false };
  }
  if (snapshot.adminError || snapshot.isAdmin == null) return { kind: "unreachable" };
  if (!snapshot.isAdmin) return { kind: "not-admin", email: snapshot.email };
  return { kind: "ready", email: snapshot.email, role: snapshot.isOwner ? "owner" : "admin", userId: snapshot.userId };
}
