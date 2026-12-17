import type { ReactNode } from "react";

/**
 * A deliberately tiny markdown renderer for admin-written content (cms_pages, FAQs).
 * It supports: paragraphs, "## " and "### " headings, "- " / "* " bullet lists,
 * "1. " numbered lists, **bold**, and [links](https://...) with http or https only.
 *
 * It never uses dangerouslySetInnerHTML. Everything is built as React elements, so
 * any HTML in the source is shown as text, not run. Links with other schemes
 * (javascript:, data:, relative paths) are shown as plain text.
 */
export function Markdown({ source, className = "" }: { source: string; className?: string }) {
  const blocks = source.replace(/\r\n/g, "\n").split(/\n\s*\n/);
  return <div className={`space-y-4 ${className}`}>{blocks.map((b, i) => renderBlock(b.trim(), i))}</div>;
}

function renderBlock(block: string, key: number): ReactNode {
  if (!block) return null;
  const lines = block.split("\n").map((l) => l.trim());

  if (lines[0].startsWith("### ")) return <h3 key={key} className="text-lg">{inline(lines.join(" ").slice(4))}</h3>;
  if (lines[0].startsWith("## ")) return <h2 key={key} className="text-xl">{inline(lines.join(" ").slice(3))}</h2>;

  if (lines.every((l) => /^[-*] /.test(l))) {
    return (
      <ul key={key} className="list-disc space-y-1 pl-6">
        {lines.map((l, i) => <li key={i}>{inline(l.slice(2))}</li>)}
      </ul>
    );
  }
  if (lines.every((l) => /^\d+\. /.test(l))) {
    return (
      <ol key={key} className="list-decimal space-y-1 pl-6">
        {lines.map((l, i) => <li key={i}>{inline(l.replace(/^\d+\. /, ""))}</li>)}
      </ol>
    );
  }
  return <p key={key}>{inline(lines.join(" "))}</p>;
}

/** Turns **bold** and [text](url) into elements; everything else stays plain text. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      out.push(<strong key={match.index}>{match[1]}</strong>);
    } else {
      const label = match[2];
      const url = match[3];
      if (/^https?:\/\//i.test(url)) {
        out.push(
          <a key={match.index} href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline">
            {label}
          </a>,
        );
      } else {
        out.push(match[0]); // unsafe or relative link: show the source text as-is
      }
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
