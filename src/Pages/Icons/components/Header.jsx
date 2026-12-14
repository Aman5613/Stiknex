import { useState } from 'react';
import { Link, NavLink } from '../router.jsx';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { MAIN_SITE } from '../lib/api.js';

const links = [
  { to: '/icons', label: 'Icons' },
  { to: '/collections', label: 'Collections' },
  { to: '/icons?type=brand', label: 'Logos' },
  { to: '/docs', label: 'Docs & CDN' },
];

export default function Header() {
  const { dark, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }) => `hover:text-[#FFA07A] transition-colors ${isActive ? 'text-[#FFA07A]' : ''}`;

  return (
    <header className="sticky top-0 z-50 border-b backdrop-blur-md transition-all bg-[#FAF7F2]/90 border-[#EADFD5]/70 dark:bg-[#0B0F17]/90 dark:border-[#1E293B]/70">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group hover:opacity-95 transition-opacity" aria-label="Stiknex Icons home">
          <img src="/logo.png" alt="Stiknex" width="36" height="36" className="w-8 h-8 sm:w-9 sm:h-9 object-contain group-hover:scale-105 transition-transform drop-shadow-sm" />
          <span className="text-xl sm:text-2xl font-black tracking-tight text-[#0F3944] dark:text-white">
            Stiknex <span className="font-serif italic font-normal text-[#134E5E] dark:text-teal-400">Icons</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-[13px] font-semibold text-[#1E293B] dark:text-slate-300">
          {links.map((l) => (
            <NavLink key={l.label} to={l.to} className={linkCls} end={l.to === '/'}>{l.label}</NavLink>
          ))}
          <a href={MAIN_SITE} target="_blank" rel="noreferrer" className="hover:text-[#FFA07A] transition-colors">Stiknex Workspace</a>
        </nav>

        <div className="flex items-center gap-3">
          <button type="button" onClick={toggle} aria-label="Toggle theme" className="p-2.5 rounded-full transition-colors text-slate-600 hover:bg-white/70 dark:text-amber-400 dark:hover:bg-slate-800">
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link to="/icons" className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-[#134E5E] to-[#1D6A7D] hover:shadow-lg hover:shadow-[#134E5E]/25 hover:-translate-y-0.5 transition-all">
            <span>Browse Icons</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button type="button" className="md:hidden p-2.5 rounded-full text-slate-700 dark:text-slate-200" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="md:hidden border-t border-[#EADFD5]/70 dark:border-[#1E293B]/70 px-6 py-4 flex flex-col gap-4 text-sm font-semibold text-[#1E293B] dark:text-slate-300">
          {links.map((l) => (
            <Link key={l.label} to={l.to} onClick={() => setOpen(false)}>{l.label}</Link>
          ))}
          <a href={MAIN_SITE} target="_blank" rel="noreferrer">Stiknex Workspace</a>
        </nav>
      )}
    </header>
  );
}
