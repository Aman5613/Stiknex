import { useEffect, useState } from 'react';
import { Link } from '../router.jsx';
import { api, fmt } from '../lib/api.js';

const H = ({ children }) => <h2 className="text-2xl font-extrabold tracking-tight text-[#0F3944] dark:text-white">{children}</h2>;
const P = ({ children }) => <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{children}</p>;

function useLicenses() {
  const [data, setData] = useState(null);
  useEffect(() => { api.licenses().then(setData).catch(() => setData({ sets: [], contact: '' })); }, []);
  return data;
}

export function Licenses() {
  const data = useLicenses();
  const sets = data?.sets || [];
  return (
    <div className="max-w-5xl mx-auto px-6 py-12 space-y-8">
      <header className="space-y-3">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-[#0F3944] dark:text-white">
          Licences &amp; <span className="font-serif italic font-normal text-[#134E5E] dark:text-teal-400">credits</span>
        </h1>
        <P>Stiknex Icons does not own these icons. Every set below is open-source and keeps its original author and licence. Only permissive (MIT, ISC, Apache-2.0, CC0) and attribution (CC&nbsp;BY) licences are hosted. “Brand” sets contain trademarks of their owners, shown for identification only.</P>
      </header>
      <div className="grid gap-3">
        {sets.map((s) => (
          <div key={s.id} className="rounded-3xl border border-[#EADFD5] dark:border-[#1E293B] bg-white/70 dark:bg-slate-900/60 p-5 flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
            <div className="min-w-0">
              <p className="font-extrabold text-[#0F3944] dark:text-white">
                {s.name} <span className="text-xs font-bold text-[#FFA07A] ml-1">{s.id}</span>
                {s.basedOn && <span className="text-xs font-semibold text-slate-500 ml-2">based on {s.basedOn}</span>}
                {s.kind === 'brand' && <span className="ml-2 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FFA07A]/20 text-[#c2410c]">brand · trademark</span>}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {fmt(s.total)} icons · by {s.author?.url ? <a className="underline" href={s.author.url} target="_blank" rel="noreferrer">{s.author?.name}</a> : s.author?.name || 'unknown'}
              </p>
            </div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-3 flex-wrap">
              <a className="underline" href={s.license?.url || s.source} target="_blank" rel="noreferrer">{s.license?.title || s.license?.spdx}</a>
              {s.licenseClass === 'attribution' && <span className="px-2 py-0.5 rounded-full bg-[#134E5E]/10 text-[#134E5E] dark:text-teal-300">credit required</span>}
              <a className="underline" href={s.source} target="_blank" rel="noreferrer">source</a>
            </div>
          </div>
        ))}
        {data && !sets.length && <P>No sets ingested yet.</P>}
      </div>
    </div>
  );
}

export function Legal() {
  const data = useLicenses();
  const mail = data?.contact || 'legal@yourdomain.com';
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 space-y-10">
      <header className="space-y-3">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-[#0F3944] dark:text-white">
          Legal, <span className="font-serif italic font-normal text-[#134E5E] dark:text-teal-400">terms</span> &amp; takedown
        </h1>
      </header>
      <section className="space-y-3"><H>Terms of use</H>
        <P>The Stiknex Icons service (website, API, CDN, npm package) is provided “as is”, without warranty. You must follow the licence of each icon set you use — see <Link className="underline" to="/licenses">Licences</Link>. For sets that require attribution (CC BY) you must credit the author. Abusive traffic may be rate-limited or blocked.</P></section>
      <section className="space-y-3"><H>Trademarks</H>
        <P>Brand and technology logos are trademarks of their respective owners. They are shown only to identify those brands. Their presence does not imply affiliation, sponsorship or endorsement, and you may not use them to suggest that your product is made or approved by the brand owner.</P></section>
      <section className="space-y-3"><H>Privacy</H>
        <P>We store no accounts or personal profiles. We keep anonymous usage counters (which icons and search terms are popular). Standard server logs (IP, user agent) are kept briefly for security and abuse prevention.</P></section>
      <section className="space-y-3"><H>Takedown / copyright / trademark requests</H>
        <P>If you own, or represent the owner of, an icon or logo and want it removed, email <a className="underline font-semibold" href={`mailto:${mail}`}>{mail}</a> with: the icon id (e.g. <code>line:home</code>) or set, proof you are the owner or their agent, and what you want done. We aim to remove the content from our database, search indexes and CDN cache within 24 hours, and will not re-add it.</P></section>
    </div>
  );
}
