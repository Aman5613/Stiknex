import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Download, ExternalLink, FlipHorizontal, FlipVertical, RotateCcw, RotateCw, X } from 'lucide-react';
import CodeBlock from './CodeBlock.jsx';
import LottiePlayer from './LottiePlayer.jsx';
import { api, CDN } from '../lib/api.js';
import { applyOpts, hasStroke } from '../lib/svg.js';
import { ANIMS, components, cssRule, parseSvg, svgOut, svgToPng, transformSvg, unicodeInfo } from '../lib/codegen.js';

const GROUPS = [
  { title: 'SVG and CSS', tabs: [['svg', 'SVG'], ['svgcss', 'SVG + CSS'], ['css', 'CSS']] },
  { title: 'Components', tabs: [['react', 'React'], ['jsx', 'JSX'], ['vue', 'Vue'], ['svelte', 'Svelte'], ['solid', 'Solid'], ['astro', 'Astro']] },
  { title: 'Other', tabs: [['png', 'PNG'], ['data', 'Icon data'], ['unicode', 'Unicode / HTML']] },
];
const PRESETS = ['#134E5E', '#0F172A', '#E8805F', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#FFFFFF'];
const FONTS = { Inter: 'Inter, system-ui, sans-serif', Serif: 'Georgia, serif', Mono: '"JetBrains Mono", monospace', Cursive: '"Comic Sans MS", cursive' };

function save(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function useCopy() {
  const [k, setK] = useState('');
  return [k, async (key, text) => {
    try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    setK(key); setTimeout(() => setK(''), 1300);
  }];
}
const Row = ({ label, children }) => <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300"><span className="w-16 shrink-0">{label}</span>{children}</div>;

export default function IconDrawer({ item, setInfo, onClose }) {
  const [tab, setTab] = useState('svg');
  const [size, setSize] = useState(48);
  const [color, setColor] = useState('');
  const [stroke, setStroke] = useState(null);
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [anim, setAnim] = useState('');
  const [pv, setPv] = useState('light'); // preview background
  const [font, setFont] = useState('Inter');
  const [unit, setUnit] = useState('em');
  const [pretty, setPretty] = useState(true);
  const [rect, setRect] = useState(false);
  const [comment, setComment] = useState(false);
  const [pngPx, setPngPx] = useState(512);
  const [pngBg, setPngBg] = useState('');
  const [nameFmt, setNameFmt] = useState('class');
  const [busy, setBusy] = useState(false);
  const [lottieJson, setLottieJson] = useState('');
  const [copied, copy] = useCopy();

  useEffect(() => {
    setLottieJson('');
    if (item?.mo === 2) { setTab('lottie'); api.lottie(item.set, item.name).then((j) => setLottieJson(JSON.stringify(j))).catch(() => {}); } else setTab((t) => (t === 'lottie' ? 'svg' : t));
  }, [item?.id]);
  useEffect(() => { setStroke(null); setRotate(0); setFlipH(false); setFlipV(false); }, [item?.id]);
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const mono = item?.style !== 'color';
  const base = item?.svg || '';
  const initialStroke = useMemo(() => Number(/stroke-width="([\d.]+)"/.exec(base)?.[1]) || 2, [base]);
  const strokeable = hasStroke(base);
  const id = item ? `${item.set}:${item.name}` : '';

  // the customised icon (colour, weight, rotate, flip baked in) - every code tab and download is built from this
  const custom = useMemo(() => transformSvg(applyOpts(base, { color: color || null, strokeWidth: stroke, mono }), { rotate, flipH, flipV }), [base, color, stroke, mono, rotate, flipH, flipV]);
  const svgCode = useMemo(() => svgOut(custom, { unit, size: 1, px: size, pretty, rect, comment, name: item?.name }), [custom, unit, size, pretty, rect, comment, item]);
  const uni = useMemo(() => unicodeInfo(item?.cp), [item]);
  const animCls = anim ? `sx-anim-${anim}` : '';

  const code = useMemo(() => {
    if (!item) return '';
    const comps = components(svgOut(custom, { unit, size: 1, px: size, pretty: false }), item.name);
    const inl = [size !== 32 || color ? `font-size:${size}px` : '', mono && color ? `color:${color}` : ''].filter(Boolean).join(';');
    switch (tab) {
      case 'lottie': return `// Only 1 package needed — Lottie is built into stiknex-icon!\n// npm i stiknex-icon\n\n// React / JSX:\nimport { Icon } from 'stiknex-icon/react';\n\nexport default function App() {\n  return <Icon name="${id}" size={${size}} />;\n}\n\n// Plain JS / HTML:\nimport { loadLottie } from 'stiknex-icon';\nloadLottie(document.getElementById('box'), '${id}');\n\n// Direct JSON URL:\n${CDN}/api/lottie/${item.set}/${item.name}`;
      case 'svg': return svgCode;
      case 'svgcss':
        return `<link rel="stylesheet" href="${CDN}/stiknex.css">\n<script src="${CDN}/stiknex.js" defer></script>\n\n<i class="sx ${item.class}${animCls ? ` ${animCls}` : ''}"${inl ? ` style="${inl}"` : ''}></i>\n\n<!-- zero-JS: load only this icon as CSS -->\n<link rel="stylesheet" href="${CDN}/css/bundle.css?icons=${id}">\n\n<!-- if "${item.class}" exists in two collections, use the long form: ${item.classFull} -->`;
      case 'css': return `${cssRule(custom, item.class, mono)}${animCls ? `\n\n/* animation: add class "${animCls}" (from ${CDN}/stiknex.css) */` : ''}`;
      case 'react': {
        const cls = `sx ${item.class}${animCls ? ` ${animCls}` : ''}`;
        const styleParts = [size !== 48 ? `fontSize: ${size}` : '', mono && color ? `color: '${color}'` : ''].filter(Boolean);
        const styleAttr = styleParts.length ? ` style={{ ${styleParts.join(', ')} }}` : '';
        return `// 1. Using CSS class (@import "stiknex-icon" or CDN)\n<i className="${cls}"${styleAttr} />\n\n// 2. Using React component (npm i stiknex-icon)\nimport { Icon } from 'stiknex-icon/react';\n\nexport default function ${item.name.replace(/[^a-zA-Z0-9]+/g, ' ').trim().replace(/(?:^|\s)\S/g, (m) => m.trim().toUpperCase()) || 'Icon'}() {\n  return <Icon name="${id}" size={${size}}${mono && color ? ` color="${color}"` : ''}${strokeable && stroke ? ` strokeWidth={${stroke}}` : ''} />;\n}`;
      }
      case 'jsx': {
        const cls = `sx ${item.class}${animCls ? ` ${animCls}` : ''}`;
        const styleParts = [size !== 48 ? `fontSize: ${size}` : '', mono && color ? `color: '${color}'` : ''].filter(Boolean);
        const styleAttr = styleParts.length ? ` style={{ ${styleParts.join(', ')} }}` : '';
        return `<i className="${cls}"${styleAttr} aria-hidden="true" />\n\n// With long form (if "${item.class}" exists in multiple sets)\n<i className="sx ${item.classFull}${animCls ? ` ${animCls}` : ''}"${styleAttr} aria-hidden="true" />`;
      }
      case 'vue': case 'svelte': case 'solid': case 'astro': return comps[tab];
      case 'png': return `<img src="${CDN}/png/${item.set}/${item.name}.png?size=${pngPx}${mono && color ? `&color=${encodeURIComponent(color)}` : ''}${pngBg ? `&bg=${encodeURIComponent(pngBg)}` : ''}" alt="${item.name}" width="${Math.min(pngPx, 128)}" height="${Math.min(pngPx, 128)}">\n\n<!-- or the SVG file -->\n<img src="${CDN}/svg/${item.set}/${item.name}.svg" alt="${item.name}" width="${size}" height="${size}">`;
      case 'data': { const p = parseSvg(custom); return JSON.stringify({ id, name: item.name, collection: item.set, body: p.body, viewBox: p.viewBox, width: p.width, height: p.height, monochrome: mono, tags: item.tags }, null, 2); }
      default: return '';
    }
  }, [tab, item, custom, svgCode, unit, size, color, mono, strokeable, stroke, animCls, id, pngPx, pngBg]);

  const names = item ? { class: item.class, id, jsx: `<i className="sx ${item.class}" />`, tag: `<i class="sx ${item.class}"></i>`, url: `${CDN}/svg/${item.set}/${item.name}.svg` } : {};

  const isLottie = item?.mo === 2;
  const dlSvg = () => isLottie ? save(new Blob([lottieJson], { type: 'application/json' }), `${item.name}.json`) : save(new Blob([svgOut(custom, { unit: 'px', px: size, pretty: true })], { type: 'image/svg+xml' }), `${item.name}.svg`);
  const dlPng = async () => { setBusy(true); try { save(await svgToPng(custom, pngPx, pngBg), `${item.name}-${pngPx}.png`); } finally { setBusy(false); } };

  const lic = setInfo?.license; const author = setInfo?.author;
  const pvBg = pv === 'dark' ? 'bg-[#0B0F17]' : pv === 'brand' ? 'bg-gradient-to-br from-[#134E5E] to-[#1D6A7D]' : 'bg-white';
  const pvFg = color || (pv === 'light' ? '#0F3944' : '#F8FAFC');
  const reset = () => { setColor(''); setStroke(null); setRotate(0); setFlipH(false); setFlipV(false); setAnim(''); };

  return (
    <AnimatePresence>
      {item && (
        <>
          <motion.div key="bg" className="fixed inset-0 z-[60] bg-[#0F3944]/45 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} onClick={onClose} />
          <motion.aside
            key="panel" role="dialog" aria-label={`${item.name} icon`}
            className="fixed z-[70] bg-[#FAF7F2] dark:bg-[#0B0F17] border-[#EADFD5] dark:border-[#1E293B] shadow-2xl overflow-y-auto inset-x-0 bottom-0 max-h-[92vh] rounded-t-[32px] border-t md:inset-y-0 md:right-0 md:left-auto md:bottom-auto md:max-h-none md:w-[min(980px,96vw)] md:rounded-none md:rounded-l-[32px] md:border-l md:border-t-0"
            initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 32, stiffness: 420, mass: 0.7 }}
          >
            <div className="p-5 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F3944] dark:text-white truncate">{item.name}</h2>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                    <span className="px-2.5 py-1 rounded-full bg-[#134E5E] text-white">{setInfo?.name || item.set}</span>
                    {item.cat && <span className="px-2.5 py-1 rounded-full bg-[#134E5E]/10 text-[#134E5E] dark:bg-teal-950/60 dark:text-teal-300">{item.cat}</span>}
                    <span className="px-2.5 py-1 rounded-full bg-[#E8805F]/15 text-[#C2603F]">{item.dim === '3d' ? '3D' : '2D'}</span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{item.mo === 2 ? 'Lottie' : item.mo === 1 ? 'animated SVG' : mono ? 'single colour' : 'multicolour'}</span>
                  </div>
                </div>
                <button onClick={onClose} aria-label="Close" className="p-2 rounded-full hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"><X className="w-5 h-5" /></button>
              </div>

              <div className="mt-6 grid md:grid-cols-[340px_1fr] gap-7">
                {/* ---- left: preview + customise ---- */}
                <div className="space-y-5">
                  <div className={`sx-checker relative rounded-[28px] border border-[#EADFD5] dark:border-[#1E293B] ${pvBg} flex items-center justify-center h-64 overflow-hidden`}>
                    {isLottie
                      ? <LottiePlayer key={item.id} set={item.set} name={item.name} style={{ width: Math.min(size * 2, 220), height: Math.min(size * 2, 220) }} />
                      : <span className={`sx-svg block ${animCls}`} style={{ width: Math.min(size, 200), height: Math.min(size, 200), color: pvFg }} dangerouslySetInnerHTML={{ __html: custom }} />}
                    <div className="absolute bottom-3 left-3 flex gap-1.5">
                      {['light', 'dark', 'brand'].map((b) => <button key={b} type="button" onClick={() => setPv(b)} aria-label={`${b} background`} className={`w-5 h-5 rounded-full border-2 ${pv === b ? 'border-[#E8805F]' : 'border-white/70'} ${b === 'light' ? 'bg-white' : b === 'dark' ? 'bg-[#0B0F17]' : 'bg-[#1D6A7D]'}`} />)}
                    </div>
                  </div>

                  <div className="space-y-3.5 rounded-3xl border p-4 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
                    <Row label="Size"><input type="range" min="16" max="256" step="2" value={size} onChange={(e) => setSize(+e.target.value)} className="flex-1 accent-[#1D6A7D]" /><span className="font-mono w-12 text-right">{size}px</span></Row>
                    {strokeable && <Row label="Weight"><input type="range" min="0.5" max="3" step="0.25" value={stroke ?? initialStroke} onChange={(e) => setStroke(+e.target.value)} className="flex-1 accent-[#1D6A7D]" /><span className="font-mono w-12 text-right">{stroke ?? initialStroke}</span></Row>}
                    {mono && (
                      <Row label="Colour">
                        <input type="color" value={color || '#134E5E'} onChange={(e) => setColor(e.target.value)} className="w-8 h-8 rounded-full border-0 bg-transparent cursor-pointer" aria-label="Icon colour" />
                        <div className="flex flex-wrap gap-1">{PRESETS.map((c) => <button key={c} type="button" onClick={() => setColor(c)} aria-label={c} className="w-4.5 h-4.5 w-[18px] h-[18px] rounded-full border border-black/10" style={{ background: c }} />)}</div>
                      </Row>
                    )}
                    <Row label="Rotate / flip">
                      <button type="button" onClick={() => setRotate((r) => (r + 90) % 360)} className="p-1.5 rounded-lg border border-[#EADFD5] dark:border-slate-700" aria-label="Rotate 90°"><RotateCw className="w-4 h-4" /></button>
                      <button type="button" onClick={() => setFlipH(!flipH)} className={`p-1.5 rounded-lg border ${flipH ? 'bg-[#134E5E] text-white border-[#134E5E]' : 'border-[#EADFD5] dark:border-slate-700'}`} aria-label="Flip horizontal"><FlipHorizontal className="w-4 h-4" /></button>
                      <button type="button" onClick={() => setFlipV(!flipV)} className={`p-1.5 rounded-lg border ${flipV ? 'bg-[#134E5E] text-white border-[#134E5E]' : 'border-[#EADFD5] dark:border-slate-700'}`} aria-label="Flip vertical"><FlipVertical className="w-4 h-4" /></button>
                      <span className="font-mono text-[11px]">{rotate}°</span>
                    </Row>
                    <Row label="Animation">
                      <div className="flex flex-wrap gap-1">{ANIMS.map((a) => <button key={a} type="button" onClick={() => setAnim(a)} className={`px-2 py-1 rounded-full text-[10px] font-bold ${anim === a ? 'bg-[#134E5E] text-white' : 'bg-[#FAF7F2] text-slate-600 dark:bg-slate-900 dark:text-slate-300'}`}>{a || 'none'}</button>)}</div>
                    </Row>
                    <Row label="Font">
                      <select value={font} onChange={(e) => setFont(e.target.value)} className="rounded-full px-3 py-1.5 bg-[#FAF7F2] dark:bg-slate-900 outline-none">{Object.keys(FONTS).map((f) => <option key={f}>{f}</option>)}</select>
                    </Row>
                    <div className="rounded-2xl px-4 py-3 bg-[#FAF7F2] dark:bg-slate-900 flex items-center gap-2 overflow-hidden" style={{ fontFamily: FONTS[font], fontSize: Math.min(size, 44), color: pvFg === '#F8FAFC' ? undefined : pvFg }}>
                      <span className={`sx-svg inline-block shrink-0 ${animCls}`} style={{ width: '1em', height: '1em' }} dangerouslySetInnerHTML={{ __html: custom }} />
                      <span className="truncate text-[#0F3944] dark:text-slate-100" style={{ fontSize: '0.8em' }}>{item.name}</span>
                    </div>
                    {(color || stroke || rotate || flipH || flipV || anim) && <button onClick={reset} className="inline-flex items-center gap-1 text-xs font-bold text-[#1D6A7D] dark:text-teal-300"><RotateCcw className="w-3 h-3" />Reset</button>}
                  </div>

                  <div className="flex gap-3">
                    <button onClick={dlSvg} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#134E5E] to-[#1D6A7D] hover:shadow-lg hover:-translate-y-0.5 transition-all"><Download className="w-3.5 h-3.5" />{isLottie ? 'JSON' : 'SVG'}</button>
                    <button onClick={dlPng} disabled={busy} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full text-xs font-bold border bg-white border-[#EADFD5] text-[#0F3944] hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700 dark:text-white disabled:opacity-60 transition-all"><Download className="w-3.5 h-3.5" />{busy ? 'Rendering…' : `PNG ${pngPx}`}</button>
                  </div>
                </div>

                {/* ---- right: use it ---- */}
                <div className="min-w-0 space-y-5">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0F3944] dark:text-white mb-2">Use <span className="text-[#E8805F]">{item.name}</span> icon</h3>
                    <div className="flex gap-2">
                      <select value={nameFmt} onChange={(e) => setNameFmt(e.target.value)} className="rounded-2xl px-3 py-2.5 text-xs font-semibold bg-white border border-[#EADFD5] dark:bg-slate-900 dark:border-slate-700 dark:text-white outline-none">
                        <option value="class">CSS class</option><option value="id">Icon id</option><option value="tag">HTML tag</option><option value="url">SVG URL</option>
                      </select>
                      <div className="flex-1 min-w-0 rounded-2xl px-4 py-2.5 text-xs font-mono bg-white border border-[#EADFD5] dark:bg-slate-900 dark:border-slate-700 dark:text-white truncate">{names[nameFmt]}</div>
                      <button onClick={() => copy('name', names[nameFmt])} className="px-3.5 rounded-2xl text-white bg-[#1D6A7D]" aria-label="Copy name">{copied === 'name' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}</button>
                    </div>
                  </div>

                  {isLottie && (
                    <div className="rounded-2xl border border-emerald-300/70 bg-emerald-50/80 dark:border-emerald-700/60 dark:bg-emerald-950/30 p-4 text-xs leading-relaxed text-emerald-950 dark:text-emerald-200 space-y-1">
                      <p className="font-extrabold">Built into <code className="font-mono">stiknex-icon</code> — no extra install needed!</p>
                      <p>Use <code className="font-mono">&lt;Icon name="{id}" /&gt;</code> from <code className="font-mono">stiknex-icon/react</code> or <code className="font-mono">loadLottie()</code> from <code className="font-mono">stiknex-icon</code> (Lottie player is bundled automatically).</p>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {(isLottie ? [{ title: 'Lottie', tabs: [['lottie', 'Lottie / JS'], ['data', 'Icon data']] }] : GROUPS).map((g) => (
                      <div key={g.title} className="flex flex-wrap items-center gap-2">
                        <span className="w-28 text-[11px] font-bold text-slate-500 dark:text-slate-400">{g.title}:</span>
                        {g.tabs.map(([t, label]) => (
                          <button key={t} onClick={() => setTab(t)} className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-bold border transition-colors ${tab === t ? 'bg-[#134E5E] text-white border-[#134E5E]' : 'bg-white text-slate-600 border-[#EADFD5] hover:border-[#1D6A7D] dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'}`}>{label}</button>
                        ))}
                      </div>
                    ))}
                  </div>

                  {['svg', 'vue', 'svelte', 'solid', 'astro'].includes(tab) && (
                    <div className="space-y-2.5 rounded-2xl border p-4 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
                      <Row label="Size">
                        {['auto', 'px', 'em', 'none'].map((u) => <label key={u} className="inline-flex items-center gap-1.5 cursor-pointer"><input type="radio" name="unit" checked={unit === u} onChange={() => setUnit(u)} className="accent-[#134E5E]" />{u}</label>)}
                      </Row>
                      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={pretty} onChange={(e) => setPretty(e.target.checked)} className="accent-[#134E5E]" />Prettify code</label>
                        <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={rect} onChange={(e) => setRect(e.target.checked)} className="accent-[#134E5E]" />Add empty rectangle</label>
                        <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={comment} onChange={(e) => setComment(e.target.checked)} className="accent-[#134E5E]" />Add comment with icon name</label>
                      </div>
                    </div>
                  )}

                  {tab === 'png' && (
                    <div className="flex flex-wrap items-center gap-4 rounded-2xl border p-4 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
                      <label className="flex items-center gap-2">Size<select value={pngPx} onChange={(e) => setPngPx(+e.target.value)} className="rounded-full px-3 py-1.5 bg-[#FAF7F2] dark:bg-slate-900 outline-none">{[32, 64, 128, 256, 512, 1024, 2048].map((n) => <option key={n} value={n}>{n}px</option>)}</select></label>
                      <label className="flex items-center gap-2">Background
                        <select value={pngBg} onChange={(e) => setPngBg(e.target.value)} className="rounded-full px-3 py-1.5 bg-[#FAF7F2] dark:bg-slate-900 outline-none"><option value="">transparent</option><option value="#ffffff">white</option><option value="#000000">black</option></select>
                      </label>
                      <button onClick={dlPng} disabled={busy} className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-full text-white bg-[#134E5E]"><Download className="w-3.5 h-3.5" />Download PNG</button>
                    </div>
                  )}

                  {tab === 'unicode' ? (
                    uni ? (
                      <div className="rounded-2xl border p-4 space-y-2.5 bg-white border-[#EADFD5] dark:bg-[#131A26] dark:border-[#1E293B]">
                        <div className="text-5xl leading-none">{uni.char}</div>
                        {[['HTML (decimal)', uni.dec], ['HTML (hex)', uni.hex], ['Unicode', uni.u], ['CSS content', `content: "${uni.css}";`], ['JavaScript', `"${uni.js}"`], ['Character', uni.char]].map(([l, v]) => (
                          <div key={l} className="flex items-center gap-3 text-xs">
                            <span className="w-28 font-bold text-slate-500">{l}</span>
                            <code className="flex-1 truncate font-mono text-[#0F3944] dark:text-teal-200">{v}</code>
                            <button onClick={() => copy(l, v)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Copy ${l}`}>{copied === l ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}</button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="rounded-2xl p-4 text-xs leading-relaxed bg-white border border-[#EADFD5] text-slate-600 dark:bg-[#131A26] dark:border-[#1E293B] dark:text-slate-300">This is a vector icon, not a Unicode character, so it has no HTML entity like <code>&amp;#128522;</code>. Emoji collections (look for the “Emoji” style) show their codes here. For this icon use the SVG, CSS class or component tabs.</p>
                    )
                  ) : (
                    <CodeBlock key={tab} lang={tab === "svg" ? "svg" : tab === "css" ? "css" : tab === "data" ? "json" : ["react", "jsx", "solid"].includes(tab) ? "jsx" : "html"} code={code} />
                  )}

                  {item.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((t) => <span key={t} className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#134E5E]/10 text-[#134E5E] dark:bg-teal-950/60 dark:text-teal-300">{t}</span>)}
                    </div>
                  )}

                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {lic?.title ? <>Licence: <b>{lic.title}</b>{lic.url && <> <a className="inline-flex items-center gap-0.5 underline" href={lic.url} target="_blank" rel="noreferrer">view<ExternalLink className="w-3 h-3" /></a></>}. </> : null}
                    {author?.name ? <>Author: {author.name}. </> : null}
                    Check the licence (attribution may be required) before commercial use.
                  </p>
                </div>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
