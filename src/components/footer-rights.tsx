import { showSampleNotices } from "@/lib/footer-sample";
import { publishedSeedListings } from "@/lib/sample-catalog";

export function FooterRights({ rights, sample }: { rights: string; sample: string }) {
  const showSample = showSampleNotices(publishedSeedListings());
  return (
    <span>
      {rights}
      {showSample ? ` · ${sample}` : null}
    </span>
  );
}
