import { useEffect, useState } from 'react';
import { Link } from '../router.jsx';
import { motion } from 'framer-motion';
import Lenis from 'lenis';
import { ArrowRight, Boxes, CheckCircle2, Code2, DatabaseZap, Package, Search, ShieldCheck, Zap, Globe } from 'lucide-react';
import SearchBox from '../components/SearchBox.jsx';
import SetsMarquee from '../components/SetsMarquee.jsx';
import Collections from './Collections.jsx';
import CodeBlock from '../components/CodeBlock.jsx';
import IconDrawer from '../components/IconDrawer.jsx';
import useGsapReveal, { useGsapRevealSelf } from '../hooks/useGsapReveal.js';
import { api, CDN, fmt } from '../lib/api.js';

const TILE_SETS = ['line', 'stroke', 'brand', 'logo'];

const FEATURES = [
  { icon: Search, title: 'Instant search', text: 'Fuzzy + prefix matching. Type “gthb”, still find GitHub.' },
  { icon: Code2, title: 'Class, SVG or PNG', text: 'Copy a CSS class, raw SVG code or render a PNG at any size and colour.' },
  { icon: Package, title: 'npm + CDN', text: 'One package for React, web components and plain HTML. Or just link our CDN.' },
  { icon: DatabaseZap, title: 'One library, every set', text: 'Line, stroke, clean and solid styles, plus brand and multicolor logos — all under one name.' },
  { icon: Zap, title: 'Edge-cached', text: 'Immutable cache headers + Redis. Icons load in a few milliseconds.' },
  { icon: ShieldCheck, title: 'Open & licence-aware', text: 'Every icon shows its original licence and author, so you can ship with confidence.' },
];

const USAGE = {
  CDN: `<link rel="stylesheet" href="${CDN}/stiknex.css">\n<script src="${CDN}/stiknex.js" defer></script>\n\n<i class="sx sx-home"></i>\n<i class="sx sx-github"></i>\n<i class="sx sx-react"></i>\n<sx-icon name="stroke:heart" size="32" color="crimson"></sx-icon>`,
  npm: `npm i stiknex-icon\n\nnpx sx-icon add line:home stroke:heart --out src/icons --format tsx\nnpx sx-icon search "arrow left"`,
  React: `import { Icon } from 'stiknex-icon/react';\n\nexport default () => (\n  <Icon name="line:home" size={24} color="#134E5E" strokeWidth={1.5} />\n);`,
  Image: `<img src="${CDN}/svg/line/home.svg?size=32&color=%23134E5E">\n<img src="${CDN}/png/brand/github.png?size=256">`,
};

export default function Landing() {
  const [tiles, setTiles] = useState([]);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState('CDN');
  const featRef = useGsapReveal({ stagger: 0.08 });
  const heroRef = useGsapRevealSelf({ y: 20 });

  useEffect(() => {
    Promise.all(TILE_SETS.map((s) => api.search({ q: '', set: s, limit: 4, page: 2 }).catch(() => ({ items: [] }))))
      .then((rs) => setTiles(rs.flatMap((r) => r.items)));
    api.stats().then(setStats).catch(() => {});
  }, []);

  // Smooth scroll on desktop only, exactly like the Stiknex landing
  useEffect(() => {
    if (!window.matchMedia('(min-width: 1024px)').matches) return;
    const lenis = new Lenis({ duration: 1.1, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, wheelMultiplier: 0.9 });
    let id;
    const raf = (t) => { lenis.raf(t); id = requestAnimationFrame(raf); };
    id = requestAnimationFrame(raf);
    return () => { cancelAnimationFrame(id); lenis.destroy(); };
  }, []);

  return (
    <>
      {/* HERO */}
      <section className="relative pt-10 md:pt-16 pb-16 md:pb-24 overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          <div ref={heroRef} className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest bg-[#134E5E]/10 text-[#134E5E] dark:bg-teal-950/60 dark:text-teal-300 dark:border dark:border-teal-800/40">
              <span className="w-2 h-2 rounded-full bg-[#FFA07A] animate-ping" />
              100% Free &amp; Open-Source Icon CDN
            </span>

            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[62px] font-extrabold tracking-tight leading-[1.08] text-[#0F3944] dark:text-white">
              One search for <br />
              <span className="font-serif italic font-normal text-[#134E5E] dark:text-teal-400">{stats ? `${fmt(stats.icons)}+` : '…'} icons</span> <br />
              &amp; brand logos.
            </h1>

            <p className="text-base sm:text-lg max-w-xl leading-relaxed text-slate-600 dark:text-slate-400">
              Line, stroke, clean and solid icons, plus brand and multicolor logos — in one place. Copy a CSS class, SVG code or PNG, or install the npm package and use our free CDN.
            </p>

            <SearchBox onPick={setSelected} />

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/icons" className="inline-flex items-center gap-3 px-8 py-4 rounded-full text-sm font-bold text-white bg-gradient-to-r from-[#134E5E] to-[#1D6A7D] hover:shadow-xl hover:shadow-[#134E5E]/25 hover:-translate-y-0.5 transition-all">
                <span>Explore all icons</span><ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/docs" className="inline-flex items-center gap-2.5 px-6 py-4 rounded-full text-sm font-bold border transition-all bg-white border-[#EADFD5] text-[#0F3944] hover:bg-slate-50 shadow-sm dark:bg-slate-900 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800">
                <span className="w-6 h-6 rounded-full bg-[#134E5E]/10 dark:bg-teal-500/20 flex items-center justify-center text-[#134E5E] dark:text-teal-300"><Package className="w-3.5 h-3.5" /></span>
                <span>npm &amp; CDN docs</span>
              </Link>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-6 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> No sign-up</span>
              <span className="flex items-center gap-1.5"><Globe className="w-4 h-4" /> CORS-open CDN</span>
              <span className="flex items-center gap-1.5"><Zap className="w-4 h-4" /> Instant search</span>
            </div>
          </div>

          {/* Right hero visual — Stiknex gradient card */}
          <div className="lg:col-span-5 relative flex justify-center">
            <div className="relative w-full max-w-[460px] rounded-[36px] bg-gradient-to-br from-[#134E5E] via-[#1D6A7D] to-[#0F3944] p-7 flex flex-col justify-between shadow-2xl shadow-[#134E5E]/30 text-white overflow-hidden min-h-[480px]">
              <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-[#FFA07A]/25 blur-3xl pointer-events-none animate-orb-left" />
              <div className="absolute -bottom-16 -left-16 w-52 h-52 rounded-full bg-emerald-400/20 blur-3xl pointer-events-none animate-orb-right" />

              <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-4">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FFA07A] animate-pulse" />
                  <span className="text-[11px] uppercase font-extrabold tracking-widest text-white/90">Stiknex Icon Engine</span>
                </div>
                <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/15 text-white/90 backdrop-blur-sm">Live</span>
              </div>

              <div className="relative z-10 py-6 my-auto grid grid-cols-4 gap-3">
                {(tiles.length ? tiles : Array.from({ length: 16 })).map((t, i) => (
                  <motion.button key={t?.id || i} type="button" disabled={!t} onClick={() => t && setSelected(t)}
                    initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25 + i * 0.04, type: 'spring', stiffness: 260, damping: 20 }}
                    className="animate-peeking-card aspect-square rounded-2xl flex items-center justify-center bg-white/90 text-[#0F3944] shadow-lg hover:scale-105 hover:-rotate-3 transition-transform"
                    style={{ animationDelay: `${(i % 5) * 0.6}s` }} aria-label={t?.name}>
                    {t ? <span className="sx-svg w-7 h-7" dangerouslySetInnerHTML={{ __html: t.svg }} /> : <span className="w-7 h-7 rounded-lg shimmer" />}
                  </motion.button>
                ))}
              </div>

              <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between text-xs">
                <div><span className="block text-white/60 font-medium">Icons indexed</span><span className="font-bold text-white">{stats ? fmt(stats.icons) : '…'}</span></div>
                <div className="text-right"><span className="block text-white/60 font-medium">Icon sets</span><span className="font-bold text-[#FFA07A]">{stats ? fmt(stats.sets) : '150+'}</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SETS MARQUEE */}
      <section className="py-8 border-y border-[#EADFD5] dark:border-[#1E293B]">
        <p className="text-center text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-4">Open-source sets inside</p>
        <SetsMarquee />
      </section>

      {/* COLLECTIONS (categories, 2D / 3D, colour, licence filters) */}
      <Collections embedded />

      {/* FEATURES */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#0F3944] dark:text-white max-w-2xl">
          Everything you need to <span className="font-serif italic font-normal text-[#134E5E] dark:text-teal-400">ship icons</span> faster.
        </h2>
        <div ref={featRef} className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: I, title, text }) => (
            <div key={title} className="rounded-[28px] border p-6 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-[#134E5E]/10 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
              <span className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[#134E5E]/10 text-[#134E5E] dark:bg-teal-500/15 dark:text-teal-300"><I className="w-5 h-5" /></span>
              <h3 className="mt-4 text-lg font-bold text-[#0F3944] dark:text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* USAGE */}
      <section className="max-w-7xl mx-auto px-6 pb-20 grid lg:grid-cols-2 gap-10 items-center">
        <div className="space-y-4">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#0F3944] dark:text-white">
            Use it <span className="font-serif italic font-normal text-[#134E5E] dark:text-teal-400">anywhere.</span>
          </h2>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Plain HTML, React, Vue, Next.js or a design tool — pick the format that fits. Class names follow one simple rule: <code className="px-1.5 py-0.5 rounded bg-[#134E5E]/10 text-[#134E5E] dark:text-teal-300">sx-&#123;set&#125;-&#123;name&#125;</code>.</p>
          <div className="flex flex-wrap gap-2">
            {Object.keys(USAGE).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-full text-xs font-bold transition-colors ${tab === k ? 'bg-[#134E5E] text-white' : 'bg-white border border-[#EADFD5] text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'}`}>{k}</button>
            ))}
          </div>
        </div>
        <div className="-rotate-1 hover:rotate-0 transition-transform duration-300"><CodeBlock key={tab} lang={tab} code={USAGE[tab]} /></div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-[#134E5E] via-[#1D6A7D] to-[#0F3944] px-8 py-14 md:px-14 text-white text-center">
          <div className="absolute -top-16 -right-10 w-56 h-56 rounded-full bg-[#FFA07A]/25 blur-3xl animate-orb-left pointer-events-none" />
          <Boxes className="w-8 h-8 mx-auto text-[#FFA07A]" />
          <h2 className="mt-4 text-3xl md:text-4xl font-extrabold tracking-tight">Find your icon in seconds.</h2>
          <Link to="/icons" className="mt-7 inline-flex items-center gap-3 px-8 py-4 rounded-full text-sm font-bold bg-white text-[#0F3944] hover:-translate-y-0.5 hover:shadow-xl transition-all">
            <span>Open the icon explorer</span><ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <IconDrawer item={selected} onClose={() => setSelected(null)} />
    </>
  );
}
