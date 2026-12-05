import type { Locale } from "@/i18n/routing";
import { BUSINESS_CUSTOMERS_NOTICE } from "@/lib/consumer-notices";

export function BusinessCustomersNotice({ locale }: { locale: Locale }) {
  return (
    <p className="business-only" data-business-customers="">
      {BUSINESS_CUSTOMERS_NOTICE[locale]}
    </p>
  );
}
