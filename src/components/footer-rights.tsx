import { showSampleNotices } from "@/lib/footer-sample";

export function FooterRights({ rights, sample }: { rights: string; sample: string }) {
  const showSample = showSampleNotices();
  return (
    <span>
      {rights}
      {showSample ? ` · ${sample}` : null}
    </span>
  );
}
