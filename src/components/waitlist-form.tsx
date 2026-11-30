"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { submitWaitlistEntry } from "@/lib/waitlist/submit";
import { WAITLIST_ROLES, validateWaitlist, type FieldErrors } from "@/lib/waitlist/validate";

export function WaitlistForm() {
  const t = useTranslations("waitlist");
  const locale = useLocale();
  const open = isSupabaseConfigured();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [done, setDone] = useState<"created" | "duplicate" | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!open || pending) return;
    const data = new FormData(event.currentTarget);
    const result = validateWaitlist({
      email: data.get("email"),
      role: data.get("role"),
      consent: data.get("consent"),
      company_url: data.get("company_url"),
      locale,
    });

    if (!result.ok) {
      setDone(null);
      setErrors(result.errors);
      return;
    }

    if (result.spam) {
      setErrors({});
      setDone("created");
      return;
    }

    setPending(true);
    const status = await submitWaitlistEntry(
      async (row) => {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) return { error: { code: "unavailable" } };
        const response = await supabase.from("waitlist").insert(row);
        return { error: response.error ? { code: response.error.code } : null };
      },
      { email: result.value.email, locale: result.value.locale },
    );
    setPending(false);
    if (status === "unavailable") {
      setDone(null);
      setErrors({ form: "unavailable" });
      return;
    }
    setErrors({});
    setDone(status);
  }

  return (
    <section id="warteliste" className="scroll-mt-header pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-[3.2rem] lg:pb-[4.8rem]">
      <div className="wrap">
        <div className="grid gap-8 rounded-xl border border-line bg-bg-glass p-6 shadow-md backdrop-blur-[16px] sm:p-8 lg:grid-cols-2 lg:items-start lg:gap-12 lg:p-12">
          <div>
            <h2 className="mb-3 font-display text-[clamp(var(--text-2xl),3vw,var(--text-3xl))] font-semibold tracking-display">
              {t("title")}
            </h2>
            <p className="text-[0.875rem] leading-body text-ink-secondary">{t("intro")}</p>
          </div>
          <form className="relative grid gap-4" onSubmit={onSubmit} noValidate>
            <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
              <label htmlFor="company_url">{t("honeypot")}</label>
              <input id="company_url" name="company_url" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
            </div>
            <fieldset disabled={!open || pending} className="m-0 grid min-w-0 gap-4 border-0 p-0">
            <legend className="sr">{t("title")}</legend>
            <div className="grid gap-2">
              <label htmlFor="email" className="text-sm font-medium">
                {t("emailLabel")}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder={t("emailPlaceholder")}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? "email-error" : undefined}
                className="min-h-11 w-full rounded-md border border-line-strong bg-bg-input px-[0.85rem] py-[0.6rem] text-[1rem] text-ink placeholder:text-ink-tertiary"
              />
              {errors.email ? (
                <p id="email-error" className="text-sm text-danger">
                  {t(`errors.${errors.email}`)}
                </p>
              ) : null}
            </div>
            <div className="grid gap-2">
              <label htmlFor="role" className="text-sm font-medium">
                {t("roleLabel")}
              </label>
              <div className="relative">
                <select
                  id="role"
                  name="role"
                  required
                  defaultValue=""
                  aria-invalid={errors.role ? true : undefined}
                  aria-describedby={errors.role ? "role-error" : undefined}
                  className="min-h-11 w-full appearance-none rounded-md border border-line-strong bg-bg-input px-[0.85rem] py-[0.6rem] pr-10 text-[1rem] text-ink"
                >
                  <option value="" disabled>
                    {t("rolePlaceholder")}
                  </option>
                  {WAITLIST_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {t(`roles.${role}`)}
                    </option>
                  ))}
                </select>
                <svg
                  viewBox="0 0 12 8"
                  className="pointer-events-none absolute top-1/2 right-[0.85rem] w-3 -translate-y-1/2 text-ink-tertiary"
                  aria-hidden="true"
                >
                  <path d="M1 1.2 6 6l5-4.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              </div>
              {errors.role ? (
                <p id="role-error" className="text-sm text-danger">
                  {t(`errors.${errors.role}`)}
                </p>
              ) : null}
            </div>
            <label className="flex items-start gap-3 text-sm font-normal text-ink-secondary">
              <input
                id="consent"
                name="consent"
                type="checkbox"
                required
                className="peer sr-only"
                aria-invalid={errors.consent ? true : undefined}
                aria-describedby={errors.consent ? "consent-error" : undefined}
              />
              <span className="mt-[0.2rem] grid size-[1.15rem] shrink-0 place-items-center rounded-[0.25rem] border border-line-strong bg-bg-input peer-checked:border-accent peer-checked:bg-accent peer-checked:[&>svg]:block peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-focus">
                <svg viewBox="0 0 16 16" className="hidden size-3 text-accent-ink" aria-hidden="true">
                  <path
                    d="M3.5 8.5 6.5 11.5 12.5 4.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span>
                {t("consentBefore")}{" "}
                <Link href="/datenschutz" className="text-accent underline decoration-1 underline-offset-[0.18em] hover:text-accent-hover">
                  {t("privacyLink")}
                </Link>
                .
              </span>
            </label>
            {errors.consent ? (
              <p id="consent-error" className="text-sm text-danger">
                {t(`errors.${errors.consent}`)}
              </p>
            ) : null}
            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center justify-self-start rounded-full bg-accent px-[1.15rem] py-[0.65rem] font-display text-sm font-medium tracking-[0.01em] text-accent-ink transition-colors duration-fast ease-out hover:bg-accent-hover active:bg-accent-active disabled:cursor-not-allowed disabled:opacity-60 lg:w-max lg:min-w-44"
            >
              {t("submit")}
            </button>
            </fieldset>
            <p className="text-[0.875rem] leading-body text-ink-tertiary" role="status">
              {done === "duplicate" ? t("already") : done === "created" ? t("thanksStored") : open ? t("noteOpen") : t("note")}
            </p>
            {errors.form ? <p className="text-sm text-danger">{t(`errors.${errors.form}`)}</p> : null}
          </form>
        </div>
      </div>
    </section>
  );
}
