"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics/beacon";
import { isWaitlistDoiEnabled, postWaitlistSignup } from "@/lib/waitlist/client";
import { CONSENT_VERSION, consentTextSha256 } from "@/lib/waitlist/consent";
import { validateWaitlist, type FieldErrors } from "@/lib/waitlist/validate";

export function WaitlistForm() {
  const t = useTranslations("waitlist");
  const locale = useLocale();
  const open = isWaitlistDoiEnabled();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [done, setDone] = useState<"created" | null>(null);
  const [pending, setPending] = useState(false);
  const viewed = useRef(false);

  function markViewed() {
    if (viewed.current) return;
    viewed.current = true;
    trackEvent("waitlist_view");
  }

  useEffect(() => {
    const node = document.getElementById("warteliste");
    if (!node || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) return;
      markViewed();
      observer.disconnect();
    }, { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!open || pending) return;
    const data = new FormData(event.currentTarget);
    const result = validateWaitlist({
      email: data.get("email"),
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
    const outcome = await postWaitlistSignup({
      email: result.value.email,
      locale: result.value.locale,
      consent_accepted: true,
      consent_version: CONSENT_VERSION,
      consent_text_sha256: await consentTextSha256(result.value.locale),
      company_url: "",
      source: "web",
    });
    setPending(false);
    if (outcome !== "ok") {
      setDone(null);
      setErrors({ form: "unavailable" });
      return;
    }
    setErrors({});
    setDone("created");
    trackEvent("waitlist_submit");
  }

  const status = done === "created" ? t("thanksStored") : open ? t("noteOpen") : t("note");

  return (
    <section id="warteliste" className="waitlist scroll-mt-header pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-[3.2rem] lg:pb-[4.8rem]">
      <div className="wrap">
        <div className="waitlist-card shape-card">
          <div className="waitlist-copy">
            <h2>{t("title")}</h2>
            <p>{t("intro")}</p>
          </div>
          <form className="waitlist-form" onSubmit={onSubmit} noValidate>
            <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
              <label htmlFor="company_url">{t("honeypot")}</label>
              <input id="company_url" name="company_url" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
            </div>
            <fieldset disabled={!open || pending} className="waitlist-set">
              <legend className="sr">{t("title")}</legend>
              <div className="waitlist-fields">
                <div className="waitlist-field">
                  <label htmlFor="email">{t("emailLabel")}</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder={t("emailPlaceholder")}
                    onFocus={markViewed}
                    aria-invalid={errors.email ? true : undefined}
                    aria-describedby={errors.email ? "email-error" : undefined}
                  />
                  {errors.email ? (
                    <p id="email-error" className="waitlist-error" role="status">
                      {t(`errors.${errors.email}`)}
                    </p>
                  ) : null}
                </div>
                <div className="waitlist-field">
                  <label className="waitlist-consent">
                    <input
                      id="consent"
                      name="consent"
                      type="checkbox"
                      required
                      className="peer sr-only"
                      aria-invalid={errors.consent ? true : undefined}
                      aria-describedby={errors.consent ? "consent-error" : undefined}
                    />
                    <span className="mt-[0.2rem] inline-flex size-[1.15rem] shrink-0 items-center justify-center rounded-[0.25rem] border border-line-strong bg-bg-input peer-checked:border-accent peer-checked:bg-accent peer-checked:[&>svg]:block peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-focus">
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
                    <p id="consent-error" className="waitlist-error" role="status">
                      {t(`errors.${errors.consent}`)}
                    </p>
                  ) : null}
                </div>
                <button type="submit" className={open ? "btn btn-primary shape-ctrl" : "btn is-disabled shape-ctrl"}>
                  {t("submit")}
                </button>
              </div>
            </fieldset>
            <p className="waitlist-status" role="status">
              {status}
            </p>
            {errors.form ? (
              <p className="waitlist-error" role="status">
                {t(`errors.${errors.form}`)}
              </p>
            ) : null}
          </form>
        </div>
      </div>
    </section>
  );
}
