import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import type { Locale } from "@/i18n/routing";

export function PublicFrame({
  skip,
  sample,
  locale,
  children,
}: {
  skip: string;
  sample: { label: string; text: string } | null;
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <div className="page-bg flex min-h-full flex-col">
      <a className="skip-link" href="#inhalt">
        {skip}
      </a>
      <SiteHeader
        banner={
          sample ? (
            <p className="demo-bar">
              <strong>{sample.label}</strong>
              {" · "}
              {sample.text}
            </p>
          ) : null
        }
      />
      <div className="flex w-full min-w-0 flex-1 flex-col">{children}</div>
      <SiteFooter locale={locale} />
    </div>
  );
}
