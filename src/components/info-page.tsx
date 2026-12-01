import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { InfoBlock, InfoPageCopy } from "@/lib/info/types";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

export function InfoRich({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(LINK)) {
    const index = match.index ?? 0;
    if (index > cursor) nodes.push(text.slice(cursor, index));
    const label = match[1] ?? "";
    const href = match[2] ?? "";
    const key = `${index}:${href}`;
    if (href.startsWith("mailto:")) {
      nodes.push(
        <a key={key} href={href}>
          {label}
        </a>,
      );
    } else {
      nodes.push(
        <Link key={key} href={href}>
          {label}
        </Link>,
      );
    }
    cursor = index + match[0].length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return <>{nodes}</>;
}

export function InfoArticle({
  copy,
  home,
  breadcrumb,
}: {
  copy: InfoPageCopy;
  home: string;
  breadcrumb: string;
}) {
  return (
    <main id="inhalt" className="legal min-w-0 max-w-full">
      <div className="wrap min-w-0">
        <nav className="crumbs" aria-label={breadcrumb}>
          <Link href="/">{home}</Link>
          <span aria-hidden="true">›</span>
          <b>{copy.title}</b>
        </nav>
        <h1>{copy.title}</h1>
        <p>
          <InfoRich text={copy.lead} />
        </p>
        {copy.blocks.map((block, index) => (
          <InfoBlockView key={blockKey(block, index)} block={block} actions={copy.actions} />
        ))}
      </div>
    </main>
  );
}

function InfoBlockView({
  block,
  actions,
}: {
  block: InfoBlock;
  actions: InfoPageCopy["actions"];
}) {
  switch (block.type) {
    case "h2":
      return <h2 className="mt-10 mb-3 font-display text-2xl font-semibold tracking-display">{block.text}</h2>;
    case "p":
      return (
        <p className="mb-4">
          <InfoRich text={block.text} />
        </p>
      );
    case "ul":
      return (
        <ul className="mb-4 list-disc space-y-2 ps-6">
          {block.items.map((item) => (
            <li key={item}>
              <InfoRich text={item} />
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="mb-4 list-decimal space-y-2 ps-6">
          {block.items.map((item) => (
            <li key={item}>
              <InfoRich text={item} />
            </li>
          ))}
        </ol>
      );
    case "cards":
      return (
        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {block.items.map((item) => (
            <article key={item.title ?? item.text} className="min-w-0 rounded-lg border border-line bg-bg-elevated p-6">
              {item.title ? <h3 className="mt-0 mb-2 font-display text-xl font-semibold tracking-display">{item.title}</h3> : null}
              <p className="m-0">
                <InfoRich text={item.text} />
              </p>
            </article>
          ))}
        </div>
      );
    case "note":
      return (
        <div className="note" role="note">
          <b>{block.title}</b>
          <p>
            <InfoRich text={block.text} />
          </p>
        </div>
      );
    case "faq":
      return (
        <section>
          <h2 className="mt-10 mb-3 font-display text-2xl font-semibold tracking-display">{block.title}</h2>
          <div className="faq-list">
            {block.items.map((item) => (
              <details key={item.q} className="faq">
                <summary>{item.q}</summary>
                <div className="faq-body">
                  <p>
                    <InfoRich text={item.a} />
                  </p>
                </div>
              </details>
            ))}
          </div>
        </section>
      );
    case "actions":
      if (!actions) return null;
      return (
        <div className="form-actions">
          <Link href={actions.primary.href} className="btn btn-primary shape-ctrl">
            {actions.primary.label}
          </Link>
          <Link href={actions.secondary.href} className="btn btn-ghost shape-ctrl">
            {actions.secondary.label}
          </Link>
        </div>
      );
    default:
      return null;
  }
}

function blockKey(block: InfoBlock, index: number) {
  if (block.type === "h2" || block.type === "faq") return `${block.type}:${block.type === "h2" ? block.text : block.title}`;
  if (block.type === "note") return `note:${block.title}`;
  return `${block.type}:${index}`;
}
