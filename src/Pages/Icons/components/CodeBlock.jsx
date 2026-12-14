import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export default function CodeBlock({ code, lang, className = '' }) {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const t = document.createElement('textarea');
      t.value = code; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    setOk(true);
    setTimeout(() => setOk(false), 1400);
  };
  return (
    <div className={`relative group rounded-2xl bg-[#0F3944] text-white border border-white/10 shadow-lg ${className}`}>
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 text-[11px]">
        <span className="font-bold text-white/70">{lang}</span>
        <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 font-semibold transition-colors">
          {ok ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
          {ok ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 text-[12px] leading-relaxed overflow-x-auto whitespace-pre text-emerald-200"><code>{code}</code></pre>
    </div>
  );
}
