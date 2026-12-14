import { Link } from '../router.jsx';
import { MAIN_SITE } from '../lib/api.js';

export default function Footer() {
  return (
    <footer className="border-t border-[#EADFD5] dark:border-[#1E293B] mt-8">
      <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col md:flex-row gap-6 md:items-center md:justify-between text-sm text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="" width="28" height="28" className="w-7 h-7 object-contain" />
          <p>
            <span className="font-bold text-[#0F3944] dark:text-white">Stiknex Icons</span> — free, open-source icons &amp; logos for everyone.
          </p>
        </div>
        <nav className="flex flex-wrap gap-6 font-semibold">
          <Link to="/icons" className="hover:text-[#FFA07A] transition-colors">Icons</Link>
          <Link to="/docs" className="hover:text-[#FFA07A] transition-colors">Docs</Link>
          <Link to="/licenses" className="hover:text-[#FFA07A] transition-colors">Licences</Link>
          <Link to="/legal" className="hover:text-[#FFA07A] transition-colors">Legal &amp; Takedown</Link>
          <a href={MAIN_SITE} target="_blank" rel="noreferrer" className="hover:text-[#FFA07A] transition-colors">Stiknex Workspace</a>
        </nav>
      </div>
      <p className="max-w-7xl mx-auto px-6 pb-8 text-xs text-slate-500">
        Every icon keeps the licence, author and copyright of its original set (see Licences). Brand logos are trademarks of their respective owners, shown for identification only. Owner? Request removal on the Legal page.
      </p>
    </footer>
  );
}
