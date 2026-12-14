import { memo } from 'react';
import LottiePlayer from './LottiePlayer.jsx';

// Plain button + CSS only (no per-card JS animation, no framer-motion) and content-visibility,
// so thousands of cards stay smooth. Icon size / colour / weight come from the grid via CSS variables.
function IconCard({ item, onOpen, anim, label, color }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      title={`${item.name} · ${label || item.set}`}
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 148px' }}
      className="group flex flex-col items-center gap-2.5 rounded-2xl border px-2 pt-5 pb-3 transition-[transform,box-shadow,border-color] duration-150 active:scale-95 bg-white border-[#EADFD5] hover:border-[#1D6A7D] hover:shadow-xl hover:shadow-[#134E5E]/10 hover:-translate-y-0.5 dark:bg-[#131A26] dark:border-[#1E293B] dark:hover:border-teal-500/60"
    >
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
    </button>
  );
}
export default memo(IconCard);
