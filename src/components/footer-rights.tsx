import { showSampleNotices } from "@/lib/footer-sample";
import { isExampleCatalog } from "@/lib/sample-catalog";

export function FooterRights({ rights, sample }: { rights: string; sample: string }) {
  const showSample = showSampleNotices(isExampleCatalog());
  return (
    <span>
      {rights}
      {showSample ? ` · ${sample}` : null}
    </span>
  );
}
