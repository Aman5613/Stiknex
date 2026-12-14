// Bundled into sx-classes.full.js: the whole engine runs in the browser, no network. Heavier (~1 s of CPU on first build on slow phones).
import { generate, parse } from './engine.mjs';
const style = document.createElement('style'); style.setAttribute('data-sx-classes', ''); document.head.appendChild(style);
const seen = new Set(); let timer = 0;
const MAYBE = /^[!-]?[a-z0-9[][\w:/%.\-[\]#(),!=&'"*+|~$^?]*$/i;
function collect(root) {
  const els = root.nodeType === 1 ? [root, ...root.querySelectorAll('[class]')] : [];
  let dirty = false;
  for (const el of els) { const cn = el.getAttribute?.('class'); if (!cn) continue; for (const t of cn.split(/\s+/)) if (t && t.length < 160 && !seen.has(t) && MAYBE.test(t)) { seen.add(t); dirty = true; } }
  if (dirty) { clearTimeout(timer); timer = setTimeout(() => { style.textContent = generate([...seen].filter((c) => parse(c))); }, 16); }
}
const start = () => { collect(document.documentElement); new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'attributes') collect(m.target); else m.addedNodes.forEach((n) => n.nodeType === 1 && collect(n)); } }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); };
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
window.sxClasses = { generate, refresh: () => { seen.clear(); collect(document.documentElement); } };
