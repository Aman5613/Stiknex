/* eslint-disable react-refresh/only-export-components */
import { useState, Children } from 'react';
import { Check, Copy, Info, AlertTriangle } from 'lucide-react';

export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
}

/** Code box. `tabs` = [{label, lang, code}] or a single `code`. */
export function Code({ code, lang = '', tabs }) {
  const list = tabs || [{ label: lang, lang, code }];
  const [i, setI] = useState(0);
  const [ok, setOk] = useState(false);
  const cur = list[Math.min(i, list.length - 1)];
  const copy = async () => { await copyText(cur.code); setOk(true); setTimeout(() => setOk(false), 1300); };
  return (
    <div className="not-prose my-5 rounded-2xl overflow-hidden bg-[#0F3944] text-white border border-white/10 shadow-lg">
      <div className="flex items-center justify-between gap-2 px-3 border-b border-white/10 text-[11px]">
        <div className="flex overflow-x-auto no-scrollbar">
          {list.length > 1 ? list.map((t, k) => (
            <button key={t.label} type="button" onClick={() => setI(k)}
              className={`px-3 py-2.5 font-bold whitespace-nowrap border-b-2 transition-colors ${k === i ? 'border-[#FFA07A] text-white' : 'border-transparent text-white/55 hover:text-white'}`}>{t.label}</button>
          )) : <span className="px-2 py-2.5 font-bold text-white/60">{cur.label || cur.lang}</span>}
        </div>
        <button type="button" onClick={copy} className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 font-semibold transition-colors">
          {ok ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}{ok ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 text-[12.5px] leading-relaxed overflow-x-auto whitespace-pre text-emerald-100"><code>{cur.code}</code></pre>
    </div>
  );
}

export const Page = ({ eyebrow, title, lead, children }) => (
  <article className="min-w-0">
    {eyebrow && <p className="text-xs font-bold uppercase tracking-wider text-[#1D6A7D] dark:text-teal-400 mb-2">{eyebrow}</p>}
    <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#0F3944] dark:text-white">{title}</h1>
    {lead && <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400 max-w-3xl">{lead}</p>}
    <div className="mt-8 space-y-4">{children}</div>
  </article>
);

export const H2 = ({ children }) => {
  const id = slugify(Children.toArray(children).join(''));
  return <h2 id={id} data-toc="2" className="group scroll-mt-28 pt-8 text-2xl font-extrabold tracking-tight text-[#0F3944] dark:text-white border-t border-[#EADFD5] dark:border-[#1E293B] first:border-0 first:pt-0">
    <a href={`#${id}`} className="no-underline">{children}</a></h2>;
};
export const H3 = ({ children }) => {
  const id = slugify(Children.toArray(children).join(''));
  return <h3 id={id} data-toc="3" className="scroll-mt-28 pt-4 text-lg font-bold text-[#0F3944] dark:text-slate-100">{children}</h3>;
};
export const P = ({ children }) => <p className="text-[15px] leading-7 text-slate-600 dark:text-slate-400">{children}</p>;
export const C = ({ children }) => <code className="px-1.5 py-0.5 rounded-md text-[13px] font-mono bg-[#134E5E]/10 text-[#0F3944] dark:bg-teal-400/10 dark:text-teal-200">{children}</code>;
export const UL = ({ children }) => <ul className="list-disc pl-6 space-y-1.5 text-[15px] leading-7 text-slate-600 dark:text-slate-400">{children}</ul>;

export function Callout({ kind = 'info', title, children }) {
  const warn = kind === 'warn';
  const Icon = warn ? AlertTriangle : Info;
  return (
    <div className={`my-5 flex gap-3 rounded-2xl border p-4 text-sm leading-6 ${warn
      ? 'border-amber-300/60 bg-amber-50 text-amber-900 dark:bg-amber-400/10 dark:border-amber-400/30 dark:text-amber-200'
      : 'border-[#134E5E]/20 bg-[#134E5E]/5 text-slate-700 dark:bg-teal-400/5 dark:border-teal-400/20 dark:text-slate-300'}`}>
      <Icon className="w-4 h-4 mt-1 shrink-0" />
      <div>{title && <p className="font-bold mb-0.5">{title}</p>}{children}</div>
    </div>
  );
}

export function Table({ head, rows }) {
  return (
    <div className="my-5 overflow-x-auto rounded-2xl border border-[#EADFD5] dark:border-[#1E293B]">
      <table className="w-full text-left text-[13px]">
        <thead className="bg-[#134E5E]/5 dark:bg-white/5 text-[#0F3944] dark:text-slate-200">
          <tr>{head.map((h) => <th key={h} className="px-4 py-2.5 font-bold whitespace-nowrap">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-[#EADFD5] dark:divide-[#1E293B] text-slate-600 dark:text-slate-400">
          {rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k} className={`px-4 py-2 align-top ${k === 0 ? 'font-mono text-[12.5px] text-[#134E5E] dark:text-teal-300 whitespace-nowrap' : ''}`}>{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

/** Tiles = [{to,title,text,icon}] */
export function Tiles({ items, Link }) {
  return (
    <div className="grid sm:grid-cols-2 gap-4 my-6">
      {items.map((t) => (
        <Link key={t.to} to={t.to} className="group rounded-2xl p-5 border border-[#EADFD5] dark:border-[#1E293B] bg-white/60 dark:bg-white/[0.03] hover:border-[#FFA07A] hover:-translate-y-0.5 hover:shadow-lg transition-all">
          <p className="font-extrabold text-[#0F3944] dark:text-white group-hover:text-[#FFA07A] transition-colors">{t.title}</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.text}</p>
        </Link>
      ))}
    </div>
  );
}
