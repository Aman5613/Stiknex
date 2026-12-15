import { memo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import LottiePlayer from './LottiePlayer.jsx';

// Plain button + CSS only (no per-card JS animation, no framer-motion) and content-visibility,
// so thousands of cards stay smooth. Icon size / colour / weight come from the grid via CSS variables.
function IconCard({ item, onOpen, anim, label, color }) {
  const [copied, setCopied] = useState(false);

  const onCopy = (e) => {
    e.stopPropagation();
    const snippet = item.mo === 2 ? `<Icon name="${item.id}" />` : `<i className="sx ${item.class}" />`;
    navigator.clipboard?.writeText(snippet).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }).catch(() => {});
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(item); } }}
      title={`${item.name} · ${label || item.set}`}
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 148px' }}
      className="relative group cursor-pointer flex flex-col items-center gap-2.5 rounded-2xl border px-2 pt-5 pb-3 transition-[transform,box-shadow,border-color] duration-150 active:scale-95 bg-white border-[#EADFD5] hover:border-[#1D6A7D] hover:shadow-xl hover:shadow-[#134E5E]/10 hover:-translate-y-0.5 dark:bg-[#131A26] dark:border-[#1E293B] dark:hover:border-teal-500/60"
    >
      <button
        type="button"
        onClick={onCopy}
        aria-label={copied ? 'Copied' : `Copy ${item.name}`}
        title={copied ? 'Copied!' : (item.mo === 2 ? `Copy <Icon name="${item.id}" />` : `Copy <i className="sx ${item.class}" />`)}
        className={`absolute top-2 right-2 p-1.5 rounded-lg border text-[11px] transition-opacity ${copied ? 'opacity-100 bg-emerald-50 border-emerald-300 text-emerald-600 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-400' : 'opacity-0 group-hover:opacity-100 focus:opacity-100 bg-white/90 border-[#EADFD5] text-slate-500 hover:text-[#134E5E] hover:border-[#1D6A7D] dark:bg-slate-900/90 dark:border-slate-700 dark:text-slate-300'}`}
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
      <span className="flex items-center justify-center h-[var(--isz,44px)] w-full">
        {item.mo === 2 ? (
          <LottiePlayer set={item.set} name={item.name} hoverOnly className="block" style={{ width: 'var(--isz,44px)', height: 'var(--isz,44px)' }} />
        ) : (
        <span
          className={`sx-svg block transition-colors ${color ? '' : 'text-[#0F3944] dark:text-slate-100 group-hover:text-[#1D6A7D] dark:group-hover:text-teal-300'} ${anim || ''}`}
          style={{ width: 'var(--isz,44px)', height: 'var(--isz,44px)', color: color || undefined }}
          dangerouslySetInnerHTML={{ __html: item.svg }}
        />
        )}
      </span>
      <span className="w-full truncate text-center text-[12px] font-semibold text-slate-700 dark:text-slate-300">{item.name}</span>
      <span className="w-full truncate text-center text-[10px] font-bold text-[#E8805F] -mt-1.5">{label || item.set}</span>
    </div>
  );
}
export default memo(IconCard);
