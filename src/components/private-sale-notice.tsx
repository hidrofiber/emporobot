import type { Locale } from "@/i18n/routing";
import { PRIVATE_SALE_LINK, PRIVATE_SALE_NOTICE, TERMS_SECTION_8 } from "@/lib/consumer-notices";
import { getBasePath } from "@/lib/site";

/** Trailing slash before the hash, same as the rest of the static export. */
export function termsSectionHref(locale: Locale) {
  const [path, hash] = TERMS_SECTION_8.split("#");
  return `${getBasePath()}/${locale}${path}/#${hash}`;
}

export function PrivateSaleNotice({ locale }: { locale: Locale }) {
  return (
    <p className="private-sale-note" data-private-sale-notice="">
      {PRIVATE_SALE_NOTICE[locale]}{" "}
      <a href={termsSectionHref(locale)}>{PRIVATE_SALE_LINK[locale]}</a>
    </p>
  );
}
