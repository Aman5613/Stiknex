import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '../router.jsx';
import { Search, Loader2 } from 'lucide-react';
import { api } from '../lib/api.js';
import useDebounce from '../hooks/useDebounce.js';

/** Hero search: instant (debounced) results dropdown. Enter -> full explorer. */
export default function SearchBox({ onPick }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const dq = useDebounce(q, 160);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!dq.trim()) { setItems([]); return; }
    let live = true;
    setBusy(true);
    api.search({ q: dq, limit: 10 }).then((r) => live && setItems(r.items)).catch(() => live && setItems([])).finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [dq]);

  useEffect(() => {
    const h = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const go = (e) => { e.preventDefault(); nav(`/icons?q=${encodeURIComponent(q.trim())}`); };

  return (
    <div ref={box} className="relative w-full max-w-xl">
      <form onSubmit={go} className="flex items-center gap-3 rounded-full border px-5 py-3.5 shadow-sm transition-shadow focus-within:shadow-lg focus-within:shadow-[#134E5E]/15 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
        {busy ? <Loader2 className="w-5 h-5 animate-spin text-[#1D6A7D]" /> : <Search className="w-5 h-5 text-[#1D6A7D]" />}
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search icons… try “arrow”, “github”, “react”"
          className="flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-slate-400 text-[#0F3944] dark:text-white"
          aria-label="Search icons"
        />
        <button type="submit" className="hidden sm:inline-flex px-4 py-1.5 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#134E5E] to-[#1D6A7D]">Search</button>
      </form>

      {open && q.trim() && (
        <div className="absolute z-30 left-0 right-0 mt-2 rounded-3xl border overflow-hidden shadow-2xl bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
          {items.length === 0 && !busy && <p className="p-5 text-sm text-slate-500">No icons found for “{q}”.</p>}
          <ul className="max-h-80 overflow-y-auto p-2">
            {items.map((it) => (
              <li key={it.id}>
                <button type="button" onClick={() => { setOpen(false); onPick ? onPick(it) : nav(`/icons?q=${encodeURIComponent(it.name)}&set=${it.set}`); }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-left hover:bg-[#FAF7F2] dark:hover:bg-slate-800/60 transition-colors">
                  <span className="sx-svg w-6 h-6 text-[#0F3944] dark:text-slate-100" dangerouslySetInnerHTML={{ __html: it.svg }} />
                  <span className="flex-1 text-sm font-semibold text-[#0F3944] dark:text-white">{it.name}</span>
                  <span className="text-[11px] font-bold text-[#FFA07A]">{it.set}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
