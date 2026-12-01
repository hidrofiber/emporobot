import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";

const root = process.cwd();

function source(file: string) {
  return readFileSync(path.join(root, file), "utf8");
}

test("public account copy stays informal and does not promise a later launch", () => {
  expect(de.auth.unavailable).toBe("Noch nicht verfügbar");
  expect(en.auth.unavailable).toBe("Not available yet");
  expect(de.auth.signInFailed).toBe("Anmeldung fehlgeschlagen. E-Mail oder Passwort prüfen.");
  expect(en.auth.signInFailed).toBe("Sign-in failed. Check the email or password.");
  expect(de.auth.passwordHint).toBe("Mindestens 10 Zeichen.");
  expect(en.auth.passwordHint).toBe("At least 10 characters.");
  expect(de.auth.inboxTitle).toBe("Prüfe dein Postfach");
  expect(en.auth.inboxTitle).toBe("Check your inbox");
  expect(de.auth.inboxBody).not.toMatch(/@/);
  expect(en.auth.inboxBody).not.toMatch(/@/);
  expect(de.auth.resend).toBe("Bestätigungs-E-Mail erneut senden");
  expect(en.auth.resend).toBe("Send the confirmation email again");
  expect(de.auth.forgotSentTitle).toBe("E-Mail unterwegs");
  expect(en.auth.forgotSentTitle).toBe("Email on its way");
  expect(de.auth.resetSavedTitle).toBe("Passwort gespeichert");
  expect(de.auth.resetInvalidTitle).toBe("Link ungültig oder abgelaufen");
  expect(de.auth.resetInvalidLink).toBe("Neuen Link anfordern");
  expect(de.auth.companyLabel).toBe("Firmenname, optional");
  expect(en.auth.companyLabel).toBe("Company name, optional");
  expect(de.auth.vatLabel).toBe("USt-IdNr., optional");
  expect(en.auth.vatLabel).toBe("VAT number, optional");
  expect(de.nav.login).toBe("Anmelden");
  expect(en.nav.login).toBe("Sign in");
  expect(de.nav.register).toBe("Registrieren");
  const joined = `${JSON.stringify(de.auth)}\n${JSON.stringify(en.auth)}`;
  expect(joined).not.toMatch(/Demnächst|Coming soon|in Kürze|Coming soon/i);
});

test("the google mark stays monochrome and the auth routes keep their slugs", () => {
  const mark = source("src/components/auth/google-mark.tsx");
  expect(mark).toContain('fill="currentColor"');
  expect(mark.toLowerCase()).not.toMatch(/4285f4|34a853|fbbc05|ea4335/);
  for (const slug of ["anmelden", "registrieren", "passwort-vergessen", "passwort-zuruecksetzen"]) {
    expect(source(`src/app/(site)/[locale]/(public)/${slug}/page.tsx`)).toContain(`path: "/${slug}"`);
  }
  expect(source("src/app/(site)/[locale]/(public)/auth/callback/page.tsx")).toContain('path: "/auth/callback"');
  const forms = [
    "src/components/auth/sign-in-form.tsx",
    "src/components/auth/register-form.tsx",
    "src/components/auth/forgot-password-form.tsx",
    "src/components/auth/reset-password-form.tsx",
    "src/components/auth/password-field.tsx",
  ]
    .map(source)
    .join("\n");
  expect(forms).toContain('autoComplete="username"');
  expect(forms).toContain('autoComplete="current-password"');
  expect(forms).toContain('autoComplete="new-password"');
  expect(forms).toContain("aria-pressed={visible}");
  expect(forms).not.toMatch(/placeholder=/);
  expect(source("src/components/auth-controls.tsx")).toContain('href="/anmelden"');
  expect(source("src/app/globals.css")).toContain("flex: 1 1 0%");
});
