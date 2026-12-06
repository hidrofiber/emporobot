import { cloneElement, isValidElement, type ReactNode } from "react";
import type { Locale } from "@/i18n/routing";

export type LegalLink = (href: string, children: ReactNode) => ReactNode;

type Inline =
  | { type: "text"; text: string }
  | { type: "break" }
  | { type: "code"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "mark"; text: string };

type Block =
  | { type: "heading"; level: number; inlines: Inline[] }
  | { type: "paragraph"; inlines: Inline[] }
  | { type: "quote"; paragraphs: Inline[][] }
  | { type: "draft"; text: string }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "table"; headers: Inline[][]; rows: Inline[][][]; caption: string };

/** A blockquote whose only text is this sentence renders as a section draft note. */
const DRAFT_NOTES = new Set(["Entwurf – noch nicht rechtlich geprüft", "Draft – not yet legally reviewed"]);

const MARK = "legal-mark";

const TABLE_SCROLL: Record<Locale, { label: string; hint: string }> = {
  de: { label: "Tabelle, seitwärts scrollbar", hint: "Seitwärts scrollen" },
  en: { label: "Table, scroll sideways", hint: "Scroll sideways" },
};

export function normalizeLegalHref(href: string) {
  if (href === "/en/privacy" || href === "/privacy" || href === "/de/datenschutz" || href === "/en/datenschutz") {
    return "/datenschutz";
  }
  return href;
}

function pushText(out: Inline[], text: string) {
  const index = text.indexOf("⚖️");
  if (index === -1) {
    if (text) out.push({ type: "text", text });
    return;
  }
  if (index > 0) out.push({ type: "text", text: text.slice(0, index) });
  out.push({ type: "mark", text: text.slice(index) });
}

function closingBracket(input: string, from: number) {
  for (let i = from; i < input.length; i += 1) {
    if (input[i] === "`") {
      const end = input.indexOf("`", i + 1);
      if (end === -1) return -1;
      i = end;
      continue;
    }
    if (input[i] === "]") return i;
  }
  return -1;
}

function parseInline(input: string, autolink = true): Inline[] {
  const out: Inline[] = [];
  let text = "";
  let i = 0;

  const flush = () => {
    pushText(out, text);
    text = "";
  };

  while (i < input.length) {
    const rest = input.slice(i);
    const lineBreak = /^<br\s*\/?>/i.exec(rest);
    if (lineBreak) {
      flush();
      out.push({ type: "break" });
      i += lineBreak[0].length;
      continue;
    }

    if (rest.startsWith("`")) {
      const end = input.indexOf("`", i + 1);
      if (end !== -1) {
        flush();
        out.push({ type: "code", text: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    if (rest.startsWith("**")) {
      const end = input.indexOf("**", i + 2);
      if (end !== -1) {
        flush();
        out.push({ type: "strong", children: parseInline(input.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    if (rest.startsWith("*")) {
      const end = input.indexOf("*", i + 1);
      if (end !== -1) {
        flush();
        out.push({ type: "em", children: parseInline(input.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }

    if (rest.startsWith("[")) {
      const close = closingBracket(input, i + 1);
      if (close !== -1) {
        const label = input.slice(i + 1, close);
        if (input[close + 1] === "(") {
          const urlEnd = input.indexOf(")", close + 2);
          if (urlEnd !== -1) {
            flush();
            out.push({
              type: "link",
              href: normalizeLegalHref(input.slice(close + 2, urlEnd).trim()),
              children: parseInline(label, false),
            });
            i = urlEnd + 1;
            continue;
          }
        } else {
          flush();
          out.push({ type: "mark", text: `[${label}]` });
          i = close + 1;
          continue;
        }
      }
    }

    if (autolink) {
      const url = /^https?:\/\/[^\s<>\]]+/.exec(rest);
      if (url) {
        const href = url[0].replace(/[.,;:)]+$/, "");
        flush();
        out.push({ type: "link", href, children: [{ type: "text", text: href }] });
        i += href.length;
        continue;
      }

      const email = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(rest);
      if (email) {
        const address = email[0].replace(/[.,;:)]+$/, "");
        flush();
        out.push({
          type: "link",
          href: `mailto:${address}`,
          children: [{ type: "text", text: address }],
        });
        i += address.length;
        continue;
      }
    }

    text += input[i];
    i += 1;
  }

  flush();
  return out;
}

function isSeparator(line: string) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function splitRow(line: string) {
  let value = line.trim();
  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|")) value = value.slice(0, -1);
  return value.split("|").map((cell) => parseInline(cell.trim()));
}

function isBlockStart(line: string) {
  return (
    /^#{1,4}\s+/.test(line) ||
    line.startsWith(">") ||
    /^[-*]\s+/.test(line) ||
    /^\d+\.\s+/.test(line) ||
    line.trim().startsWith("|")
  );
}

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  let caption = "";
  const captionCount = new Map<string, number>();

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      caption = heading[2].trim();
      blocks.push({ type: "heading", level: heading[1].length, inlines: parseInline(caption) });
      i += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const quoted: string[] = [];
      while (i < lines.length && (lines[i].startsWith(">") || lines[i].trim() === "")) {
        if (lines[i].trim() === "" && !lines[i + 1]?.startsWith(">")) break;
        quoted.push(lines[i].startsWith(">") ? lines[i].replace(/^>\s?/, "") : "");
        i += 1;
      }
      const draftText = quoted.map((quotedLine) => quotedLine.trim()).filter(Boolean).join(" ");
      if (DRAFT_NOTES.has(draftText)) {
        blocks.push({ type: "draft", text: draftText });
        continue;
      }
      const paragraphs: Inline[][] = [];
      let current: string[] = [];
      const flushQuote = () => {
        if (current.length > 0) paragraphs.push(parseInline(current.join(" ")));
        current = [];
      };
      for (const quotedLine of quoted) {
        if (quotedLine.trim() === "") flushQuote();
        else current.push(quotedLine.trim());
      }
      flushQuote();
      blocks.push({ type: "quote", paragraphs });
      continue;
    }

    if (line.trim().startsWith("|") && isSeparator(lines[i + 1] ?? "")) {
      const headers = splitRow(line);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      const count = (captionCount.get(caption) ?? 0) + 1;
      captionCount.set(caption, count);
      blocks.push({
        type: "table",
        headers,
        rows,
        caption: count > 1 ? `${caption} (${count})` : caption,
      });
      continue;
    }

    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const ordered = /^\d+\.\s+/.test(line);
      const pattern = ordered ? /^\d+\.\s+/ : /^[-*]\s+/;
      const items: Inline[][] = [];
      while (i < lines.length && pattern.test(lines[i])) {
        items.push(parseInline(lines[i].replace(pattern, "")));
        i += 1;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const paragraph = [line.trim()];
    i += 1;
    while (i < lines.length && lines[i].trim() !== "" && !isBlockStart(lines[i])) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: "paragraph", inlines: parseInline(joinParagraph(paragraph)) });
  }

  return blocks;
}

function joinParagraph(lines: string[]) {
  return lines.reduce((acc, line) => {
    if (!acc) return line;
    if (/<br\s*\/?>$/i.test(acc)) return acc + line;
    return `${acc} ${line}`;
  }, "");
}

function codeNodes(text: string, key: string) {
  const parts = text.split(/(\[[^\]\n]+\])/g).filter((part) => part !== "");
  return (
    <code key={key} className="rounded-sm bg-bg-subtle px-1">
      {parts.map((part, index) =>
        part.startsWith("[") && part.endsWith("]") ? (
          <mark key={index} className={MARK}>
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </code>
  );
}

function inlineText(nodes: Inline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "text":
        case "code":
        case "mark":
          return node.text;
        case "strong":
        case "em":
        case "link":
          return inlineText(node.children);
        default:
          return "";
      }
    })
    .join("");
}

/** Section numbers such as 8 or 4.2 become stable anchors (`/agb#8`). */
export function headingAnchor(inlines: Inline[]) {
  const match = /^(\d+(?:\.\d+)?[a-z]?)\b/.exec(inlineText(inlines).trim());
  return match?.[1];
}

function InlineView({ nodes, renderLink }: { nodes: Inline[]; renderLink: LegalLink }) {
  return nodes.map((node, index) => renderInline(node, index, renderLink));
}

function renderInline(node: Inline, index: number, renderLink: LegalLink): ReactNode {
  const key = String(index);
  switch (node.type) {
    case "text":
      return node.text;
    case "break":
      return <br key={key} />;
    case "code":
      return codeNodes(node.text, key);
    case "strong":
      return (
        <strong key={key}>
          <InlineView nodes={node.children} renderLink={renderLink} />
        </strong>
      );
    case "em":
      return (
        <em key={key}>
          <InlineView nodes={node.children} renderLink={renderLink} />
        </em>
      );
    case "mark":
      return (
        <mark key={key} className={MARK}>
          {node.text}
        </mark>
      );
    case "link": {
      const linked = renderLink(
        node.href,
        <InlineView nodes={node.children} renderLink={renderLink} />,
      );
      if (isValidElement(linked)) return cloneElement(linked, { key });
      return linked;
    }
    default:
      return null;
  }
}

const HEADING = [
  "",
  "mb-4 font-display text-3xl font-semibold tracking-display",
  "mt-10 mb-3 font-display text-2xl font-semibold tracking-display",
  "mt-8 mb-2 font-display text-xl font-semibold tracking-display",
  "mt-6 mb-2 font-display text-lg font-semibold tracking-display",
];

export function stripEditorial(source: string) {
  return source.replace(/<!--[\s\S]*?-->/g, "");
}

export function renderLegalMarkdown(source: string, renderLink: LegalLink, locale: Locale = "de") {
  const scroll = TABLE_SCROLL[locale];
  return parseBlocks(stripEditorial(source)).map((block, index) => {
    const key = String(index);
    switch (block.type) {
      case "heading": {
        const Tag = `h${block.level}` as "h1" | "h2" | "h3" | "h4";
        const anchor = headingAnchor(block.inlines);
        return (
          <Tag key={key} id={anchor} className={HEADING[block.level]}>
            <InlineView nodes={block.inlines} renderLink={renderLink} />
          </Tag>
        );
      }
      case "paragraph":
        return (
          <p key={key} className="mb-4">
            <InlineView nodes={block.inlines} renderLink={renderLink} />
          </p>
        );
      case "draft":
        return (
          <p
            key={key}
            role="note"
            className="legal-draft mb-4 max-w-full break-words rounded-md border border-sand bg-sand-muted px-3 py-2 text-sm font-medium text-ink"
          >
            {block.text}
          </p>
        );
      case "quote":
        return (
          <blockquote key={key} className="mb-4 border-s border-sand bg-bg-subtle px-4 py-3 text-ink-secondary">
            {block.paragraphs.map((paragraph, paragraphIndex) => (
              <p key={paragraphIndex} className={paragraphIndex === block.paragraphs.length - 1 ? undefined : "mb-3"}>
                <InlineView nodes={paragraph} renderLink={renderLink} />
              </p>
            ))}
          </blockquote>
        );
      case "list": {
        const Tag = block.ordered ? "ol" : "ul";
        const className = block.ordered
          ? "mb-4 list-decimal space-y-2 ps-6"
          : "mb-4 list-disc space-y-2 ps-6";
        return (
          <Tag key={key} className={className}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <InlineView nodes={item} renderLink={renderLink} />
              </li>
            ))}
          </Tag>
        );
      }
      case "table":
        return (
          <div key={key} className="mb-4 min-w-0 max-w-full">
            <p className="mb-2 text-sm text-ink-secondary md:hidden">{scroll.hint}</p>
            <div
              tabIndex={0}
              role="region"
              aria-label={block.caption ? `${block.caption}. ${scroll.label}` : scroll.label}
              className="max-w-full overflow-x-auto"
            >
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  {block.headers.map((cell, cellIndex) => (
                    <th key={cellIndex} scope="col" className="border border-line bg-bg-subtle px-3 py-2 text-start font-medium">
                      <InlineView nodes={cell} renderLink={renderLink} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} className="border border-line px-3 py-2 align-top">
                        <InlineView nodes={cell} renderLink={renderLink} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        );
      default:
        return null;
    }
  });
}
