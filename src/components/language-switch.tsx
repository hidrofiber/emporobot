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
    <div className="lang-switch" role="group" aria-label={t("language")}>
      {routing.locales.map((code, index) => {
        const active = locale === code;
        return (
          <span key={code} style={{ display: "contents" }}>
            {index > 0 ? <span aria-hidden="true">·</span> : null}
            <Link
              href={href}
              locale={code}
              hrefLang={code}
              lang={code}
              aria-current={active ? "page" : undefined}
            >
              {code.toUpperCase()}
            </Link>
          </span>
        );
      })}
    </div>
  );
}

function subscribeNotFound() {
  return () => {};
}
