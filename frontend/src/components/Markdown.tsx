/** Minimal, safe Markdown renderer for assistant answers: **bold**, *italic*, bullets, paragraphs.
    No HTML is injected, so answers can't run scripts. */
import { Fragment, type ReactNode } from "react";

function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|\[[a-z]+[#:][^\]]+\])/gi);
  return parts.map((p, i) => {
    if (/^\*\*.+\*\*$/.test(p)) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (/^(\*|_).+(\*|_)$/.test(p)) return <em key={i}>{p.slice(1, -1)}</em>;
    if (/^\[[a-z]+[#:].+\]$/i.test(p)) return <span key={i} className="mx-0.5 rounded bg-brand-50 px-1 py-px text-[11px] font-medium text-brand-700">{p.slice(1, -1)}</span>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { blocks.push(<ul key={blocks.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>); list = []; } };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (/^[-*•]\s+/.test(line)) { list.push(line.replace(/^[-*•]\s+/, "")); continue; }
    flush();
    if (!line) continue;
    if (/^#{1,4}\s/.test(line)) blocks.push(<p key={blocks.length}><strong>{inline(line.replace(/^#+\s/, ""))}</strong></p>);
    else blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="prose-chat text-sm leading-relaxed text-ink-800">{blocks}</div>;
}
