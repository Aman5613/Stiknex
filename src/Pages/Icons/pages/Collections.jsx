import { useEffect, useMemo, useState } from 'react';
import { Link } from '../router.jsx';
import { Search } from 'lucide-react';
import { api, fmt } from '../lib/api.js';

const GROUPS = ['Animated & Lottie', 'Brands & Logos', 'Emoji', '3D', 'Colour & Flat', 'Line icons', 'Solid icons', 'Duotone & Styles', 'Pixel & Sketch', 'Classics'];
export function groupOf(s) {
  if (s.style === 'animated' || s.style === 'lottie' || (s.animCount || 0) > (s.total || 1) * 0.5) return 'Animated & Lottie';
  if (s.kind === 'brand' || ['brand', 'logo'].includes(s.style)) return 'Brands & Logos';
  if (s.style === 'emoji') return 'Emoji';
  if (s.dim === '3d') return '3D';
  if (s.palette || ['color', 'flat'].includes(s.style)) return 'Colour & Flat';
  if (s.style === 'line') return 'Line icons';
  if (s.style === 'solid') return 'Solid icons';
  if (['duotone', 'sharp', 'rounded'].includes(s.style)) return 'Duotone & Styles';
  if (['pixel', 'sketch'].includes(s.style)) return 'Pixel & Sketch';
  return 'Classics';
}
const pill = (on) => `px-3.5 py-1.5 rounded-full text-[11.5px] font-bold border transition-colors ${on ? 'bg-[#134E5E] text-white border-[#134E5E]' : 'bg-white text-slate-600 border-[#EADFD5] hover:border-[#1D6A7D] dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'}`;

export default function Collections({ embedded = false }) {
  const [meta, setMeta] = useState(() => api.peekSets() || { sets: [], styles: {} });
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [dim, setDim] = useState('');
  const [pal, setPal] = useState('');
  const [style, setStyle] = useState('');
  const [lic, setLic] = useState('');
  useEffect(() => { api.sets().then(setMeta).catch(() => {}); }, []);

  const list = useMemo(() => meta.sets.filter((s) => {
    if (q && !s.name.toLowerCase().includes(q.toLowerCase())) return false;
    if (group && groupOf(s) !== group) return false;
    if (dim && (s.dim || '2d') !== dim) return false;
    if (pal === 'color' && !(s.palette || s.kind === 'brand')) return false;
    if (pal === 'mono' && (s.palette || s.kind === 'brand')) return false;
    if (style && s.style !== style) return false;
    if (lic && s.licenseClass !== lic) return false;
    return true;
  }), [meta, q, group, dim, pal, style, lic]);

  const grouped = useMemo(() => {
    const m = {};
    for (const s of list) (m[groupOf(s)] ||= []).push(s);
    return GROUPS.filter((g) => m[g]).map((g) => [g, m[g]]);
  }, [list]);
  const counts = useMemo(() => { const m = {}; for (const s of meta.sets) { const g = groupOf(s); m[g] = (m[g] || 0) + 1; } return m; }, [meta]);
  const styles = [...new Set(meta.sets.map((s) => s.style))];

  return (
    <div className={embedded ? 'max-w-7xl mx-auto px-6 py-16' : 'max-w-7xl mx-auto px-6 py-10'}>
      <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#0F3944] dark:text-white">Browse collections</h2>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{fmt(meta.sets.length)} collections · {fmt(meta.sets.reduce((a, s) => a + (s.total || 0), 0))} icons. Pick a style, 2D or 3D, mono or colour.</p>

      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border px-4 py-2 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
          <Search className="w-4 h-4 text-[#1D6A7D]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter collections…" className="bg-transparent outline-none text-sm w-44 text-[#0F3944] dark:text-white" />
        </div>
        <select value={style} onChange={(e) => setStyle(e.target.value)} className="rounded-full px-4 py-2 text-xs font-bold border bg-white border-[#EADFD5] dark:bg-slate-900 dark:border-slate-700 dark:text-white outline-none">
          <option value="">Any style</option>{styles.map((s) => <option key={s} value={s}>{meta.styles?.[s] || s}</option>)}
        </select>
        <select value={lic} onChange={(e) => setLic(e.target.value)} className="rounded-full px-4 py-2 text-xs font-bold border bg-white border-[#EADFD5] dark:bg-slate-900 dark:border-slate-700 dark:text-white outline-none">
          <option value="">Any licence</option><option value="permissive">Permissive (MIT, ISC, CC0…)</option><option value="attribution">Attribution (CC BY…)</option><option value="sharealike">Share-alike</option>
        </select>
        <div className="flex gap-1.5">{[['', 'All'], ['2d', '2D'], ['3d', '3D']].map(([v, l]) => <button key={l} className={pill(dim === v)} onClick={() => setDim(v)}>{l}</button>)}</div>
        <div className="flex gap-1.5">{[['', 'Any colour'], ['mono', 'Single colour'], ['color', 'Multicolour']].map(([v, l]) => <button key={l} className={pill(pal === v)} onClick={() => setPal(v)}>{l}</button>)}</div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button className={pill(!group)} onClick={() => setGroup('')}>All groups</button>
        {GROUPS.filter((g) => counts[g]).map((g) => <button key={g} className={pill(group === g)} onClick={() => setGroup(g)}>{g} <span className="opacity-60">{counts[g]}</span></button>)}
      </div>

      {!meta.sets.length && <p className="py-16 text-center text-slate-500">Loading collections…</p>}
      {grouped.map(([g, sets]) => (
        <section key={g} className="mt-10">
          <h3 className="text-xl font-extrabold text-[#0F3944] dark:text-white">{g} <span className="text-sm font-semibold text-slate-400">({sets.length} collections)</span></h3>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sets.map((s) => (
              <Link key={s.id} to={`/icons?set=${s.id}`} style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 112px' }} className="group flex items-center gap-4 rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#134E5E]/10 bg-white border-[#EADFD5] hover:border-[#1D6A7D] dark:bg-[#131A26] dark:border-[#1E293B]">
                <span className="sx-svg w-12 h-12 shrink-0 text-[#134E5E] dark:text-teal-300 group-hover:scale-110 transition-transform" dangerouslySetInnerHTML={{ __html: s.sample || '' }} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-extrabold text-[#0F3944] dark:text-white">{s.name}</span>
                  <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">{fmt(s.total)} icons · {s.license?.spdx || s.license?.title || 'licence'}</span>
                  <span className="mt-1 flex gap-1 text-[9px] font-bold">
                    <span className="px-1.5 py-0.5 rounded-full bg-[#134E5E]/10 text-[#134E5E] dark:bg-teal-950/60 dark:text-teal-300">{meta.styles?.[s.style] || s.style}</span>
                    {s.dim === '3d' && <span className="px-1.5 py-0.5 rounded-full bg-[#E8805F]/15 text-[#C2603F]">3D</span>}
                    {(s.palette || s.kind === 'brand') && <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">colour</span>}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {meta.sets.length > 0 && !list.length && <p className="py-16 text-center text-slate-500">No collections match these filters.</p>}
    </div>
  );
}
