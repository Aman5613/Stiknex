/* eslint-disable react-refresh/only-export-components */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useAppContext } from '../../context/AppContext.jsx';
import { fuzzyMatchScore } from '../../utils/smartSearch.js';

export const PRODUCTS = [
  { id: 'icon', label: 'Icons', base: '/icon', pkg: 'stiknex-icon' },
  { id: 'fonts', label: 'Fonts', base: '/fonts', pkg: 'stiknex-fonts' },
  { id: 'classes', label: 'CSS Classes', base: '/classes', pkg: 'stiknex-classes' },
];

function useToc(deps) {
  const [items, setItems] = useState([]);
  const [active, setActive] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      const hs = [...document.querySelectorAll('main article [data-toc]')];
      setItems(hs.map((h) => ({ id: h.id, text: h.textContent, lvl: Number(h.dataset.toc) })));
      if (!hs.length) return;
      const io = new IntersectionObserver((es) => {
        const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(vis.target.id);
      }, { rootMargin: '-90px 0px -70% 0px' });
      hs.forEach((h) => io.observe(h));
      window.__tocIo = io;
    }, 60);
    return () => { clearTimeout(t); window.__tocIo?.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { items, active };
}

/**
 * product: 'icon' | 'fonts' | 'classes'
 * nav: [{title, items:[{to,label,tag?}]}]   (to is relative to the product base, '' = index)
 * wide: hide the right-hand "On this page" column (explorers)
 */
export default function DocsShell({ product, nav, status, wide = false, children }) {
  const { darkMode, toggleDarkMode } = useAppContext();
  const { pathname } = useLocation();
  const prod = PRODUCTS.find((p) => p.id === product);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const searchRef = useRef(null);
  const { items: toc, active } = useToc([pathname]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);

  const href = (to) => (to ? `${prod.base}/${to}` : prod.base);
  const flat = useMemo(() => nav.flatMap((g) => g.items), [nav]);
  const idx = flat.findIndex((i) => href(i.to) === pathname.replace(/\/$/, ''));
  const prev = idx > 0 ? flat[idx - 1] : null;
  const next = idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null;
  const filtered = q.trim()
    ? nav.map((g) => ({ ...g, items: g.items.filter((i) => fuzzyMatchScore(q, `${g.title} ${i.label} ${i.keywords || ''}`) > 0) })).filter((g) => g.items.length)
    : nav;

  const sidebar = (
    <div className="space-y-7">
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search docs…" aria-label="Search docs"
          className="w-full pl-9 pr-12 py-2 rounded-xl text-sm bg-white/70 dark:bg-white/5 border border-[#EADFD5] dark:border-[#1E293B] outline-none focus:border-[#1D6A7D] placeholder:text-slate-400" />
        <kbd className="hidden lg:block absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 border border-[#EADFD5] dark:border-[#1E293B] rounded px-1.5 py-0.5">Ctrl K</kbd>
      </div>
      {filtered.map((g) => (
        <div key={g.title}>
          <p className="mb-2.5 px-3 text-[11px] font-extrabold uppercase tracking-wider text-[#0F3944] dark:text-white">{g.title}</p>
          <ul className="border-l border-[#EADFD5] dark:border-[#1E293B] ml-3">
            {g.items.map((i) => (
              <li key={i.to + i.label}>
                <NavLink to={href(i.to)} end
                  className={({ isActive }) => `flex items-center justify-between gap-2 -ml-px pl-4 pr-2 py-1.5 text-[13.5px] border-l transition-colors ${isActive
                    ? 'border-[#FFA07A] text-[#134E5E] dark:text-teal-300 font-bold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-[#0F3944] dark:hover:text-white hover:border-slate-400'}`}>
                  <span>{i.label}</span>
                  {i.tag && <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-[#FFA07A]/20 text-[#c2410c] dark:text-[#FFA07A]">{i.tag}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!filtered.length && <p className="px-3 text-sm text-slate-500">Nothing found for “{q}”.</p>}
    </div>
  );

  return (
    <div className="min-h-screen font-sans antialiased bg-[#FAF7F2] text-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F1F5F9] transition-colors">
      <header className="sticky top-0 z-50 border-b backdrop-blur-md bg-[#FAF7F2]/90 border-[#EADFD5]/70 dark:bg-[#0B0F17]/90 dark:border-[#1E293B]/70">
        <div className="max-w-[90rem] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" className={`${wide ? '' : 'lg:hidden '}p-2 -ml-2 rounded-full text-slate-700 dark:text-slate-200`} aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="w-5 h-5" /></button>
            <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="Stiknex home">
              <img src="/logo.png" alt="Stiknex" width="32" height="32" className="w-8 h-8 object-contain" />
              <span className="text-xl font-black tracking-tight text-[#0F3944] dark:text-white">Stiknex</span>
            </Link>
          </div>
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/60 dark:bg-white/5 border border-[#EADFD5] dark:border-[#1E293B]" aria-label="Libraries">
            {PRODUCTS.map((p) => (
              <Link key={p.id} to={p.base} className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-all ${p.id === product
                ? 'bg-gradient-to-r from-[#134E5E] to-[#1D6A7D] text-white shadow'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#FFA07A]'}`}>{p.label}</Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/tools" className="hidden xl:inline text-[13px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#FFA07A] px-2">200+ Tools</Link>
            <button type="button" onClick={toggleDarkMode} aria-label="Toggle theme" className="p-2.5 rounded-full text-slate-600 hover:bg-white/70 dark:text-amber-400 dark:hover:bg-slate-800">
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link to={`${prod.base}/${product === 'icon' ? 'icons' : product === 'fonts' ? 'browse' : 'install'}`} className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-[#134E5E] to-[#1D6A7D] hover:shadow-lg hover:-translate-y-0.5 transition-all">
              {product === 'icon' ? 'Browse icons' : product === 'fonts' ? 'Browse fonts' : 'Get started'}<ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
        <nav className="md:hidden flex gap-1 px-4 pb-2 overflow-x-auto no-scrollbar" aria-label="Libraries">
          {PRODUCTS.map((p) => (
            <Link key={p.id} to={p.base} className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${p.id === product ? 'bg-[#134E5E] text-white' : 'text-slate-600 dark:text-slate-300 bg-white/60 dark:bg-white/5'}`}>{p.label}</Link>
          ))}
        </nav>
      </header>

      {open && (
        <div className={`${wide ? '' : 'lg:hidden '}fixed inset-0 z-[60]`}>
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-[85%] max-w-xs overflow-y-auto p-5 bg-[#FAF7F2] dark:bg-[#0B0F17] border-r border-[#EADFD5] dark:border-[#1E293B]">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="mb-4 p-2 rounded-full text-slate-600 dark:text-slate-300"><X className="w-5 h-5" /></button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="max-w-[90rem] mx-auto flex">
        {!wide && <aside className="hidden lg:block w-72 shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto py-7 px-5 bg-white/65 dark:bg-[#0F1520]/85 border-r border-[#EADFD5] dark:border-[#1E293B]" aria-label="Documentation">{sidebar}</aside>}
        <main className={`flex-1 min-w-0 px-4 sm:px-6 ${wide ? 'lg:px-6 py-4' : 'xl:px-12 py-8 lg:py-10'}`}>
          {status && (
            <div className="mb-6 rounded-2xl border border-[#FFA07A]/50 bg-[#FFA07A]/10 px-4 py-3 text-[13px] text-[#9a3412] dark:text-[#FFA07A]">{status}</div>
          )}
          <div className={wide ? '' : 'max-w-3xl'}>{children}</div>
          {!wide && (prev || next) && (
            <div className="max-w-3xl mt-14 pt-6 border-t border-[#EADFD5] dark:border-[#1E293B] grid grid-cols-2 gap-4 text-sm">
              {prev ? <Link to={href(prev.to)} className="group rounded-2xl border border-[#EADFD5] dark:border-[#1E293B] p-4 hover:border-[#FFA07A] transition-colors"><span className="flex items-center gap-1 text-xs text-slate-500"><ArrowLeft className="w-3 h-3" />Previous</span><span className="font-bold text-[#0F3944] dark:text-white group-hover:text-[#FFA07A]">{prev.label}</span></Link> : <span />}
              {next ? <Link to={href(next.to)} className="group rounded-2xl border border-[#EADFD5] dark:border-[#1E293B] p-4 text-right hover:border-[#FFA07A] transition-colors"><span className="flex items-center justify-end gap-1 text-xs text-slate-500">Next<ArrowRight className="w-3 h-3" /></span><span className="font-bold text-[#0F3944] dark:text-white group-hover:text-[#FFA07A]">{next.label}</span></Link> : <span />}
            </div>
          )}
          <footer className="max-w-3xl mt-12 text-xs text-slate-500 leading-5">
            © Stiknex. Code and class names are Stiknex’s own. Third-party fonts and icons keep their original licences (see Licences). <Link to="/" className="underline">stiknex.site</Link>
          </footer>
        </main>
        {!wide && (
          <aside className="hidden xl:block w-64 shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto py-10 pr-6" aria-label="On this page">
            {toc.length > 0 && (
              <>
                <p className="text-xs font-extrabold text-[#0F3944] dark:text-white mb-3">On this page</p>
                <ul className="space-y-2 border-l border-[#EADFD5] dark:border-[#1E293B]">
                  {toc.map((t) => (
                    <li key={t.id} className={t.lvl === 3 ? 'pl-7' : 'pl-4'}>
                      <a href={`#${t.id}`} className={`block -ml-px text-[13px] leading-5 transition-colors ${active === t.id ? 'text-[#134E5E] dark:text-teal-300 font-bold' : 'text-slate-500 hover:text-[#0F3944] dark:hover:text-white'}`}>{t.text}</a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
