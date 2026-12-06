import type { Locale } from "@/i18n/routing";
import { renderLegalMarkdown, type LegalLink } from "@/lib/legal/render";

export function LegalArticle({
  markdown,
  draftNotice,
  renderLink,
  locale,
}: {
  markdown: string;
  draftNotice?: string;
  renderLink: LegalLink;
  locale: Locale;
}) {
  return (
    <>
      {draftNotice ? (
        <p role="note" className="mb-6 rounded-md border border-sand bg-sand-muted px-4 py-3 font-medium text-ink">
          {draftNotice}
        </p>
      ) : null}
      <article className="min-w-0 max-w-full break-words text-ink">
        {renderLegalMarkdown(markdown, renderLink, locale)}
      </article>
    </>
  );
}
