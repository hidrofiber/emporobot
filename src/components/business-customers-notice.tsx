import type { Locale } from "@/i18n/routing";
import { BUSINESS_CUSTOMERS_NOTICE } from "@/lib/consumer-notices";

export function BusinessCustomersNotice({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  return (
    <p className={compact ? "business-only is-compact" : "business-only"} data-business-customers="">
      {BUSINESS_CUSTOMERS_NOTICE[locale]}
    </p>
  );
}
