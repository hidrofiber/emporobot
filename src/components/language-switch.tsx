"use client";

import { Suspense, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { languageSwitchHref, pageMarksNotFound } from "@/lib/language-switch-href";

function switchLink(pathname: string, notFound: boolean, search: string) {
  const href = languageSwitchHref(pathname, notFound, search);
  const split = href.indexOf("?");
  if (split === -1) return href;
  return { pathname: href.slice(0, split), query: href.slice(split + 1) };
}

function LanguageSwitchLinks({ search }: { search: string }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const notFound = useSyncExternalStore(subscribeNotFound, pageMarksNotFound, () => false);
  const href = switchLink(pathname, notFound, search);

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

function LanguageSwitchFromUrl() {
  const params = useSearchParams();
  return <LanguageSwitchLinks search={params.toString()} />;
}

export function LanguageSwitch() {
  return (
    <Suspense fallback={<LanguageSwitchLinks search="" />}>
      <LanguageSwitchFromUrl />
    </Suspense>
  );
}

function subscribeNotFound() {
  return () => {};
}
