import { renderLegalMarkdown, type LegalLink } from "@/lib/legal/render";

export function LegalArticle({
  markdown,
  draftNotice,
  renderLink,
}: {
  markdown: string;
  draftNotice: string;
  renderLink: LegalLink;
}) {
  return (
    <>
      <p role="note" className="mb-6 rounded-md border border-sand bg-sand-muted px-4 py-3 font-medium text-ink">
        {draftNotice}
      </p>
      <article className="break-words text-ink">{renderLegalMarkdown(markdown, renderLink)}</article>
    </>
  );
}
