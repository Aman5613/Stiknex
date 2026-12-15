import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from '../router.jsx';
import { ChevronDown, Loader2, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { api, fmt } from '../lib/api.js';
import useDebounce from '../hooks/useDebounce.js';
import IconCard from '../components/IconCard.jsx';
import IconDrawer from '../components/IconDrawer.jsx';
import { ANIMS } from '../lib/codegen.js';

const PAGE = 96;
const KEYS = ['set', 'cat', 'style', 'type', 'dim', 'lic', 'motion'];
const MOTIONS = { static: 'Static', animated: 'Animated SVG', lottie: 'Lottie' };
const QUICK = [['2D', { dim: '2d' }], ['3D', { dim: '3d' }], ['Flat', { style: 'flat' }], ['Duotone', { style: 'duotone' }], ['Animated', { motion: 'animated' }], ['Lottie', { motion: 'lottie' }], ['Vector', { type: 'mono' }], ['Colour', { type: 'color' }], ['Emoji', { style: 'emoji' }], ['Brands', { type: 'brand' }]];
const TYPES = { mono: 'Vector (single colour)', color: 'Multicolour', brand: 'Brand logos' };
const DIMS = { '2d': '2D', '3d': '3D' };
const LICS = { permissive: 'Permissive (MIT, ISC, CC0…)', attribution: 'Attribution (CC BY…)', sharealike: 'Share-alike' };

function Section({ title, children, open: o = true, count }) {
  const [open, setOpen] = useState(o);
  return (
    <div className="border-t border-[#EADFD5] dark:border-[#1E293B] py-3">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between text-[13px] font-extrabold text-[#0F3944] dark:text-white">
        <span>{title}{count ? <span className="ml-2 text-[10px] font-bold text-[#E8805F]">{count}</span> : null}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

function Check({ checked, onChange, label, count, sub }) {
  return (
    <button type="button" onClick={onChange} className="w-full flex items-center gap-2.5 py-1.5 text-left group">
      <span className={`w-4 h-4 shrink-0 rounded-[5px] border flex items-center justify-center transition-colors ${checked ? 'bg-[#134E5E] border-[#134E5E]' : 'border-slate-300 dark:border-slate-600 group-hover:border-[#1D6A7D]'}`}>
        {checked && <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-white"><path d="M2.5 6.2l2.4 2.3 4.6-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </span>
      <span className="flex-1 min-w-0 truncate text-[12.5px] font-medium text-slate-700 dark:text-slate-300">{label}{sub && <span className="ml-1.5 text-[10px] text-slate-400">{sub}</span>}</span>
      {count != null && <span className="text-[11px] tabular-nums text-slate-400">{fmt(count)}</span>}
    </button>
  );
}

export default function Explorer() {
  const [sp, setSp] = useSearchParams();
  const F = useMemo(() => ({ q: sp.get('q') || '', ...Object.fromEntries(KEYS.map((k) => [k, sp.get(k) || ''])) }), [sp]);

  const [input, setInput] = useState(F.q);
  const dq = useDebounce(input, 110);
  const [meta, setMeta] = useState(() => api.peekSets() || { sets: [], categories: [], styles: {} });
  const [setFilter, setSetFilter] = useState('');
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [facets, setFacets] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [panel, setPanel] = useState(false); // mobile filter panel
  // grid look
  const [isz, setIsz] = useState(44);
  const [color, setColor] = useState('');
  const [weight, setWeight] = useState(null);
  const [anim, setAnim] = useState('');
  const req = useRef(0);
  const sentinel = useRef(null);

  const setsById = useMemo(() => Object.fromEntries(meta.sets.map((s) => [s.id, s])), [meta]);

  const patch = useCallback((o) => {
    const n = new URLSearchParams(sp);
    Object.entries(o).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    setSp(n, { replace: true });
  }, [sp, setSp]);
  const toggle = (k, v) => patch({ [k]: F[k] === v ? '' : v });

  useEffect(() => { api.sets().then(setMeta).catch(() => {}); }, []);
  useEffect(() => { if (dq !== F.q) patch({ q: dq }); /* eslint-disable-next-line */ }, [dq]);
  useEffect(() => { setInput(F.q); /* eslint-disable-next-line */ }, [F.set, F.cat, F.type]);

  const params = useCallback((p) => ({ ...F, page: p, limit: PAGE }), [F]);

  const load = useCallback(async (p) => {
    const id = ++req.current;
    setLoading(true); setError('');
    if (p === 1) {
      const c = api.peekSearch(params(1)); // instant paint from the last visit
      if (c?.items?.length) { setItems(c.items); setTotal(c.total); if (c.facets) setFacets(c.facets); }
      else setItems([]);
    }
    try {
      const r = await api.search(params(p));
      if (id !== req.current) return;
      if (r.items.length >= PAGE) api.search(params(p + 1)).catch(() => {}); // prefetch the next page
      setItems((prev) => (p === 1 ? r.items : [...prev, ...r.items]));
      setTotal(r.total);
      if (r.facets && p === 1) setFacets(r.facets);
      setDone(r.items.length < PAGE);
      setPage(p);
    } catch {
      if (id === req.current) setError('Icons are taking too long to load. Check that the server is running (npm run dev in /server) and open /api/health.');
    } finally {
      if (id === req.current) setLoading(false);
    }
  }, [params]);

  useEffect(() => { setDone(false); load(1); }, [load]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && !loading && !done && items.length) load(page + 1); }, { rootMargin: '1400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [loading, done, items.length, page, load]);

  const active = KEYS.filter((k) => F[k]);
  const nameOf = (k, v) => (k === 'set' ? setsById[v]?.name || v : k === 'type' ? TYPES[v] : k === 'dim' ? DIMS[v] : k === 'lic' ? LICS[v] : k === 'motion' ? MOTIONS[v] : k === 'style' ? meta.styles?.[v] || v : v);
  const fc = (name) => facets?.[name] || [];
  const setRows = fc('sets').filter((r) => { const s = setsById[r.id]; return !setFilter || (s?.name || r.id).toLowerCase().includes(setFilter.toLowerCase()); }).sort((a, b) => b.count - a.count);
  const allCount = fc('sets').reduce((a, r) => a + r.count, 0);

  const sidebar = (
    <div className="rounded-3xl border p-5 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-extrabold text-[#0F3944] dark:text-white">Filters</h2>
        {active.length > 0 && <button type="button" onClick={() => patch(Object.fromEntries(KEYS.map((k) => [k, ''])))} className="text-[11px] font-bold text-[#1D6A7D] dark:text-teal-300">Clear all</button>}
      </div>
      {active.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {active.map((k) => (
            <button key={k} type="button" onClick={() => patch({ [k]: '' })} className="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 rounded-full text-[11px] font-semibold bg-[#134E5E]/10 text-[#134E5E] dark:bg-teal-950/60 dark:text-teal-300">
              {nameOf(k, F[k])}<X className="w-3 h-3" />
            </button>
          ))}
        </div>
      )}

      <Section title="Dimension">
        <div className="flex gap-1.5 p-1 rounded-full bg-[#FAF7F2] dark:bg-slate-900">
          <button type="button" onClick={() => patch({ dim: '' })} className={`flex-1 py-1.5 rounded-full text-[11px] font-bold ${!F.dim ? 'bg-[#134E5E] text-white' : 'text-slate-600 dark:text-slate-300'}`}>All</button>
          {['2d', '3d'].map((id) => {
            const count = fc('dims').find((d) => d.id === id)?.count;
            return (
              <button key={id} type="button" onClick={() => toggle('dim', id)} className={`flex-1 py-1.5 rounded-full text-[11px] font-bold ${F.dim === id ? 'bg-[#134E5E] text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                {DIMS[id]}{count ? <span className="ml-1 opacity-60 font-medium">{fmt(count)}</span> : null}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Motion">
        {['static', 'animated', 'lottie'].map((id) => {
          const count = fc('motions').find((m) => m.id === id)?.count;
          return <Check key={id} checked={F.motion === id} onChange={() => toggle('motion', id)} label={MOTIONS[id]} count={count} />;
        })}
      </Section>

      <Section title="Type">
        {fc('types').map((t) => <Check key={t.id} checked={F.type === t.id} onChange={() => toggle('type', t.id)} label={TYPES[t.id]} count={t.count} />)}
      </Section>

      <Section title="Category" count={fc('cats').length || null}>
        <div className="max-h-72 overflow-y-auto -mr-2 pr-2">
          {fc('cats').map((c) => <Check key={c.id} checked={F.cat === c.id} onChange={() => toggle('cat', c.id)} label={c.id} count={c.count} />)}
        </div>
      </Section>

      <Section title="Style">
        {fc('styles').map((s) => <Check key={s.id} checked={F.style === s.id} onChange={() => toggle('style', s.id)} label={meta.styles?.[s.id] || s.id} count={s.count} />)}
      </Section>

      <Section title="Collection" count={setRows.length || null}>
        <input value={setFilter} onChange={(e) => setSetFilter(e.target.value)} placeholder="Filter collections…" className="w-full mb-2 rounded-full px-4 py-2 text-xs outline-none bg-[#FAF7F2] dark:bg-slate-900 text-[#0F3944] dark:text-white" />
        <div className="max-h-72 overflow-y-auto -mr-2 pr-2">
          <Check checked={!F.set} onChange={() => patch({ set: '' })} label="All collections" count={allCount} />
          {setRows.map((r) => <Check key={r.id} checked={F.set === r.id} onChange={() => toggle('set', r.id)} label={setsById[r.id]?.name || r.id} sub={setsById[r.id]?.dim === '3d' ? '3D' : ''} count={r.count} />)}
        </div>
      </Section>

      <Section title="Licence" open={false}>
        {fc('lics').map((l) => <Check key={l.id} checked={F.lic === l.id} onChange={() => toggle('lic', l.id)} label={LICS[l.id]} count={l.count} />)}
      </Section>
    </div>
  );

  const hasStrokeCtl = weight != null;
  return (
    <div className="w-full grid lg:grid-cols-[260px_1fr] gap-5 items-start">
      <aside className="hidden lg:block lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] overflow-y-auto">{sidebar}</aside>
      {panel && (
        <div className="lg:hidden fixed inset-0 z-[65] bg-[#0F3944]/40 backdrop-blur-sm" onClick={() => setPanel(false)}>
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-[32px] bg-[#FAF7F2] dark:bg-[#0B0F17] p-4" onClick={(e) => e.stopPropagation()}>
            {sidebar}
            <button type="button" onClick={() => setPanel(false)} className="mt-4 w-full py-3 rounded-full text-sm font-bold text-white bg-gradient-to-r from-[#134E5E] to-[#1D6A7D]">Show {fmt(total)} icons</button>
          </div>
        </div>
      )}

      <section className="min-w-0">
        <div className="flex items-center gap-3">
          <div className="flex-1 flex items-center gap-3 rounded-full border px-5 py-3.5 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B] focus-within:shadow-lg focus-within:shadow-[#134E5E]/15 transition-shadow">
            <Search className="w-5 h-5 text-[#1D6A7D]" />
            <input autoFocus value={input} onChange={(e) => { setInput(e.target.value); if (e.target.value !== F.q) { setLoading(true); setItems([]); } }} placeholder="Search icons, logos, brands…" className="flex-1 bg-transparent outline-none focus:outline-none focus-visible:outline-none text-[15px] font-medium text-[#0F3944] dark:text-white placeholder:text-slate-400" aria-label="Search icons" />
            {input && <button onClick={() => { setInput(''); patch({ q: '' }); }} aria-label="Clear"><X className="w-4 h-4 text-slate-400" /></button>}
          </div>
          <button type="button" onClick={() => setPanel(true)} className="lg:hidden inline-flex items-center gap-2 px-4 py-3.5 rounded-full text-xs font-bold border bg-white border-[#EADFD5] text-[#0F3944] dark:bg-[#131A26] dark:border-[#1E293B] dark:text-white">
            <SlidersHorizontal className="w-4 h-4" />Filters{active.length ? ` (${active.length})` : ''}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK.map(([label, o]) => {
            const on = Object.entries(o).every(([k, v]) => F[k] === v);
            return <button key={label} type="button" onClick={() => patch(on ? Object.fromEntries(Object.keys(o).map((k) => [k, ''])) : o)} className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-bold border transition-colors ${on ? 'bg-[#134E5E] text-white border-[#134E5E]' : 'bg-white text-slate-600 border-[#EADFD5] hover:border-[#1D6A7D] dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'}`}>{label}</button>;
          })}
        </div>

        {/* grid look: size, colour, weight, animation */}
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border px-4 py-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-white/70 border-[#EADFD5] dark:bg-[#131A26]/70 dark:border-[#1E293B]">
          <label className="flex items-center gap-2">Size<input type="range" min="24" max="80" step="4" value={isz} onChange={(e) => setIsz(+e.target.value)} className="w-24 accent-[#1D6A7D]" /><span className="font-mono w-9">{isz}px</span></label>
          <label className="flex items-center gap-2">Weight<input type="range" min="0.5" max="3" step="0.25" value={weight ?? 2} onChange={(e) => setWeight(+e.target.value)} className="w-24 accent-[#1D6A7D]" /><span className="font-mono w-7">{weight ?? 'auto'}</span></label>
          <label className="flex items-center gap-2">Colour<input type="color" value={color || '#134E5E'} onChange={(e) => setColor(e.target.value)} className="w-7 h-7 rounded-full border-0 bg-transparent cursor-pointer" /></label>
          <label className="flex items-center gap-2">Animation
            <select value={anim} onChange={(e) => setAnim(e.target.value)} className="rounded-full px-3 py-1.5 bg-[#FAF7F2] dark:bg-slate-900 outline-none">
              {ANIMS.map((a) => <option key={a} value={a}>{a || 'none'}</option>)}
            </select>
          </label>
          {(color || hasStrokeCtl || anim || isz !== 44) && <button type="button" onClick={() => { setColor(''); setWeight(null); setAnim(''); setIsz(44); }} className="ml-auto inline-flex items-center gap-1 text-[#1D6A7D] dark:text-teal-300"><RotateCcw className="w-3 h-3" />Reset</button>}
        </div>

        <p className="mt-4 mb-3 text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-2">
          {loading && !items.length ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching…</> : <>{fmt(total)} icons{F.q && <> for “{F.q}”</>}</>}
        </p>

        {(F.motion === 'lottie' || items.some((x) => x.mo === 2)) && (
          <div className="mb-4 rounded-2xl border border-amber-300/70 bg-amber-50/80 dark:border-amber-700/60 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-950 dark:text-amber-200">
            <b>Lottie JSON icons:</b> Ye <code className="font-mono">stiknex-icon</code> npm/CSS class (<code className="font-mono">&lt;i class="sx ..."&gt;</code>) se use nahi hote. Kisi bhi Lottie icon par click karke <code className="font-mono">lottie-web</code> + JSON URL / download snippet copy karein.
          </div>
        )}

        {error && <p className="rounded-2xl p-4 text-sm bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}

        <div
          className="sx-grid grid gap-3.5"
          data-sw={weight != null ? '' : undefined}
          style={{ gridTemplateColumns: `repeat(auto-fill,minmax(${Math.max(128, isz + 72)}px,1fr))`, '--isz': `${isz}px`, '--sw': weight ?? undefined }}
        >
          {items.map((it) => <IconCard key={it.id} item={it} onOpen={setSelected} anim={anim ? `sx-anim-${anim}` : ''} color={color} label={setsById[it.set]?.name} />)}
          {loading && !items.length && Array.from({ length: 24 }).map((_, i) => <div key={i} className="h-[148px] rounded-2xl shimmer bg-white/70 dark:bg-slate-800/40" />)}
        </div>

        {!loading && !error && items.length === 0 && <p className="py-20 text-center text-slate-500">No icons found. Try a simpler word like “arrow” or “user”, or clear a filter.</p>}
        <div ref={sentinel} className="h-16 flex items-center justify-center">{loading && items.length > 0 && <Loader2 className="w-5 h-5 animate-spin text-[#1D6A7D]" />}</div>
      </section>

      <IconDrawer item={selected} setInfo={selected ? setsById[selected.set] : null} onClose={() => setSelected(null)} />
    </div>
  );
}
