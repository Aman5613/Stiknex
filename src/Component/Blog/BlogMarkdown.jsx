// Phase 7: a small, dependency-free Markdown renderer for blog articles.
// The previous renderer only understood H2/H3/bullets/paragraphs line-by-line, so every table, code
// block and blockquote/callout the AI wrote came out as broken plain-text paragraphs. This groups
// contiguous lines into real blocks first (table / code / blockquote / list / heading / paragraph),
// so multi-line Markdown constructs render as actual tables, <pre><code>, and styled callout boxes.
import React from "react";

const slugify = (raw) =>
  raw.toLowerCase().replace(/^[\d.]+\s*/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const CALLOUT_STYLES = {
  "💡": { label: "Tip", cls: "border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-100" },
  "⚠️": { label: "Note", cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100" },
  "✅": { label: "Takeaway", cls: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100" },
};

/** Inline formatting: **bold**, *italic*, `code`, [links](url). Returns React children (array). */
function renderInline(text, keyPrefix) {
  const out = [];
  let rest = String(text ?? "");
  let i = 0;
  const pattern = /(\*\*(.+?)\*\*)|(\*(.+?)\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)]+)\))/;
  while (rest.length) {
    const m = pattern.exec(rest);
    if (!m) { out.push(rest); break; }
    if (m.index > 0) out.push(rest.slice(0, m.index));
    const key = `${keyPrefix}-${i++}`;
    if (m[1]) out.push(<strong key={key}>{renderInline(m[2], key)}</strong>);
    else if (m[3]) out.push(<em key={key}>{renderInline(m[4], key)}</em>);
    else if (m[5]) out.push(<code key={key} className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 text-[0.9em] font-mono break-words">{m[6]}</code>);
    else if (m[7]) {
      const url = m[9];
      const isInternal = url.startsWith("/") || url.includes("stiknex.site");
      out.push(
        <a
          key={key}
          href={url}
          {...(!isInternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="text-indigo-600 dark:text-indigo-400 font-bold underline underline-offset-4 hover:text-indigo-800 dark:hover:text-indigo-200 transition-colors [overflow-wrap:anywhere] break-words"
        >
          {renderInline(m[8], key)}
        </a>
      );
    }
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

function parseTable(lines) {
  const cells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  const header = cells(lines[0]);
  const rows = lines.slice(2).map(cells);
  return { header, rows };
}

/** Groups raw markdown lines into typed blocks: heading, table, code, quote, ul, ol, hr, p. */
function toBlocks(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) { i++; continue; }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const body = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) { body.push(lines[i]); i++; }
      i++; // skip closing fence
      blocks.push({ type: "code", lang, text: body.join("\n") });
      continue;
    }

    if (/^#{1,6}\s+/.test(trimmed)) {
      const level = trimmed.match(/^#+/)[0].length;
      blocks.push({ type: "heading", level, text: trimmed.replace(/^#{1,6}\s+/, "").replace(/[*_]/g, "").trim() });
      i++; continue;
    }

    if (/^\|.*\|\s*$/.test(trimmed) && i + 1 < lines.length && /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1].trim())) {
      const tableLines = [line];
      i++;
      tableLines.push(lines[i]); i++;
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i].trim())) { tableLines.push(lines[i]); i++; }
      blocks.push({ type: "table", ...parseTable(tableLines) });
      continue;
    }

    if (trimmed.startsWith(">")) {
      const body = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { body.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      blocks.push({ type: "quote", text: body.join(" ") });
      continue;
    }

    if (/^(-|\*)\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^(-|\*)\s+/.test(lines[i].trim())) { items.push(lines[i].trim().replace(/^(-|\*)\s+/, "")); i++; }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) { items.push(lines[i].trim().replace(/^\d+\.\s+/, "")); i++; }
      blocks.push({ type: "ol", items });
      continue;
    }

    if (/^(---|\*\*\*|___)\s*$/.test(trimmed)) { blocks.push({ type: "hr" }); i++; continue; }

    // paragraph: merge consecutive plain lines into one
    const para = [trimmed];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|-\s|\*\s|\d+\.\s|\|.*\|\s*$)/.test(lines[i].trim())) {
      para.push(lines[i].trim()); i++;
    }
    blocks.push({ type: "p", text: para.join(" ") });
  }
  return blocks;
}

export default function BlogMarkdown({ content }) {
  const blocks = React.useMemo(() => toBlocks(content || ""), [content]);
  return (
    <div className="space-y-6">
      {blocks.map((b, idx) => {
        const key = `b-${idx}`;
        if (b.type === "heading") {
          if (b.level === 1) return null; // title is rendered separately above
          const id = slugify(b.text);
          if (b.level === 2) {
            return (
              <h2 key={key} id={id} className="scroll-mt-28 text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white mt-10 sm:mt-12 mb-4 pb-2 border-b border-slate-200/60 dark:border-slate-800/60 break-words">
                {renderInline(b.text, key)}
              </h2>
            );
          }
          if (b.level === 3) {
            return (
              <h3 key={key} id={id} className="scroll-mt-28 text-lg sm:text-xl md:text-2xl font-bold text-slate-800 dark:text-slate-100 mt-6 sm:mt-8 mb-3 break-words">
                {renderInline(b.text, key)}
              </h3>
            );
          }
          return (
            <h4 key={key} id={id} className="scroll-mt-28 text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 mt-5 mb-2 break-words">
              {renderInline(b.text, key)}
            </h4>
          );
        }

        if (b.type === "table") {
          return (
            <div key={key} className="not-prose w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 my-2">
              <table className="w-full text-sm sm:text-base border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60">
                    {b.header.map((h, i) => (
                      <th key={i} className="text-left font-bold text-slate-900 dark:text-white px-4 py-3 border-b border-slate-200 dark:border-slate-700 whitespace-nowrap">
                        {renderInline(h, `${key}-h${i}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.filter((r) => r.length > 1 || r[0]).map((row, ri) => (
                    <tr key={ri} className="even:bg-slate-50/60 dark:even:bg-slate-800/30">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 text-slate-700 dark:text-slate-300 align-top break-words">
                          {renderInline(cell, `${key}-${ri}-${ci}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (b.type === "code") {
          return (
            <pre key={key} className="not-prose overflow-x-auto rounded-xl bg-slate-900 dark:bg-black/60 text-slate-100 p-4 text-sm leading-relaxed border border-slate-800">
              {b.lang && <div className="text-xs text-slate-400 mb-2 font-mono uppercase tracking-wide">{b.lang}</div>}
              <code className="font-mono whitespace-pre">{b.text}</code>
            </pre>
          );
        }

        if (b.type === "quote") {
          const emoji = Object.keys(CALLOUT_STYLES).find((e) => b.text.startsWith(e));
          const style = emoji ? CALLOUT_STYLES[emoji] : null;
          const body = emoji ? b.text.slice(emoji.length).trim() : b.text;
          return (
            <div key={key} className={`not-prose rounded-xl border-l-4 px-4 sm:px-5 py-3 sm:py-4 text-sm sm:text-base leading-relaxed ${style ? style.cls : "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-300"}`}>
              {renderInline(body, key)}
            </div>
          );
        }

        if (b.type === "ul") {
          return (
            <ul key={key} className="list-disc pl-5 sm:pl-6 space-y-2">
              {b.items.map((it, i) => (
                <li key={i} className="text-base sm:text-lg text-slate-700 dark:text-slate-300 break-words">{renderInline(it, `${key}-${i}`)}</li>
              ))}
            </ul>
          );
        }

        if (b.type === "ol") {
          return (
            <ol key={key} className="list-decimal pl-5 sm:pl-6 space-y-2">
              {b.items.map((it, i) => (
                <li key={i} className="text-base sm:text-lg text-slate-700 dark:text-slate-300 break-words">{renderInline(it, `${key}-${i}`)}</li>
              ))}
            </ol>
          );
        }

        if (b.type === "hr") return <hr key={key} className="border-slate-200/80 dark:border-slate-800 my-8" />;

        return (
          <p key={key} className="mb-0 text-base sm:text-lg leading-relaxed text-slate-700 dark:text-slate-300 break-words">
            {renderInline(b.text, key)}
          </p>
        );
      })}
    </div>
  );
}

export { toBlocks, slugify };
