"use client";

import { useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { languageSwitchHref, pageMarksNotFound } from "@/lib/language-switch-href";

export function LanguageSwitch() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const notFound = useSyncExternalStore(subscribeNotFound, pageMarksNotFound, () => false);
  const href = languageSwitchHref(pathname, notFound);

  return (
    <div className="inline-flex rounded-full border border-line bg-bg-glass p-0.5" role="group" aria-label={t("language")}>
      {routing.locales.map((code) => {
        const active = locale === code;
        return (
          <Link
            key={code}
            href={href}
            locale={code}
            hrefLang={code}
            lang={code}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "rounded-full bg-accent px-[0.55rem] py-[0.3rem] text-xs font-semibold tracking-wide text-accent-ink no-underline"
                : "rounded-full px-[0.55rem] py-[0.3rem] text-xs font-semibold tracking-wide text-ink-tertiary no-underline"
            }
          >
            {code.toUpperCase()}
          </Link>
        );
      })}
    </div>
  );
}

function subscribeNotFound() {
  return () => {};
}
