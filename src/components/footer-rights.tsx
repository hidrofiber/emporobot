"use client";

import { usePathname } from "@/i18n/navigation";
import { showFooterSampleMark } from "@/lib/footer-sample";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function FooterRights({ rights, sample }: { rights: string; sample: string }) {
  const pathname = usePathname();
  const showSample = showFooterSampleMark(isSupabaseConfigured(), pathname);
  return (
    <span>
      {rights}
      {showSample ? ` · ${sample}` : null}
    </span>
  );
}