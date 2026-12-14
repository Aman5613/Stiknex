import { useEffect, useState } from 'react';
import { Link } from '../router.jsx';
import { api, fmt } from '../lib/api.js';

/** Same infinite marquee strip Stiknex uses for "connected platforms" - here it shows icon sets. */
export default function SetsMarquee() {
  const [sets, setSets] = useState([]);
  useEffect(() => { api.sets().then((r) => setSets(r.sets.slice(0, 24))).catch(() => {}); }, []);
  if (!sets.length) return null;
  const row = [...sets, ...sets];
  return (
    <div className="stiknex-marquee-wrap overflow-hidden py-2" aria-label="Icon sets">
      <div className="stiknex-marquee-track gap-3">
        {row.map((s, i) => (
          <Link key={`${s.id}-${i}`} to={`/icons?set=${s.id}`} aria-hidden={i >= sets.length}
            className="mx-1.5 flex items-center gap-3 rounded-2xl border px-4 py-3 whitespace-nowrap transition-transform hover:-translate-y-0.5 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
            <span className="sx-svg w-6 h-6 text-[#134E5E] dark:text-teal-300" dangerouslySetInnerHTML={{ __html: s.sample || '' }} />
            <span>
              <span className="block text-[10px] font-semibold text-slate-500">{fmt(s.total)} icons</span>
              <span className="block text-sm font-bold text-[#0F3944] dark:text-white">{s.name}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
