import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * One custom tooltip for the whole notepad. It takes over every element that has a `title`
 * (or data-tip) inside the notepad page: the native browser tooltip is suppressed and replaced
 * by a styled one that flips above/below and never leaves the screen. Touch devices: shows on long-press.
 */
export default function GlobalTooltip({ scopeSelector = "[data-nb-root]", dark = false }) {
  const [tip, setTip] = useState(null);
  const timer = useRef(0);
  const current = useRef(null);
  const boxRef = useRef(null);
  const shown = useRef(false);
  shown.current = !!tip;

  useEffect(() => {
    const scope = () => document.querySelector(scopeSelector) || document.body;
    const restore = (el) => {
      if (el && el.dataset && el.dataset.nbTitle != null) { el.setAttribute("title", el.dataset.nbTitle); delete el.dataset.nbTitle; }
    };
    const hide = () => { clearTimeout(timer.current); restore(current.current); current.current = null; setTip(null); };
    const over = (e) => {
      if (!scope().contains(e.target)) return;
      const el = e.target.closest?.("[title],[data-nb-tip]");
      if (!el || el === current.current) return;
      restore(current.current);
      const text = el.getAttribute("data-nb-tip") || el.getAttribute("title");
      if (!text) return;
      if (el.hasAttribute("title")) { el.dataset.nbTitle = el.getAttribute("title"); el.removeAttribute("title"); }
      current.current = el;
      clearTimeout(timer.current);
      const [head, ...rest] = String(text).split("||");
      timer.current = setTimeout(() => setTip({ el, head, body: rest.join(" ") }), 350);
    };
    const out = (e) => { if (current.current && !current.current.contains(e.relatedTarget)) hide(); };
    let press = 0;
    const touchStart = (e) => { const el = e.target.closest?.("[title],[data-nb-tip]"); if (!el || !scope().contains(el)) return; press = setTimeout(() => over({ target: el }), 450); };
    const touchEnd = () => { clearTimeout(press); setTimeout(hide, 1800); };
    document.addEventListener("mouseover", over);
    document.addEventListener("mouseout", out);
    document.addEventListener("mousedown", hide, true);
    const onScroll = () => { if (shown.current) hide(); };
    document.addEventListener("scroll", onScroll, true);
    document.addEventListener("touchstart", touchStart, { passive: true });
    document.addEventListener("touchend", touchEnd);
    return () => {
      hide();
      document.removeEventListener("mouseover", over);
      document.removeEventListener("mouseout", out);
      document.removeEventListener("mousedown", hide, true);
      document.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("touchstart", touchStart);
      document.removeEventListener("touchend", touchEnd);
    };
  }, [scopeSelector]);

  const [pos, setPos] = useState({ left: -999, top: -999 });
  useEffect(() => {
    if (!tip || !boxRef.current) return;
    const r = tip.el.getBoundingClientRect();
    const b = boxRef.current.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight, pad = 8;
    let top = r.bottom + 8;
    if (top + b.height > vh - pad) top = r.top - b.height - 8;      // no room below -> above
    let left = r.left + r.width / 2 - b.width / 2;
    left = Math.max(pad, Math.min(left, vw - b.width - pad));
    setPos({ left, top: Math.max(pad, top) });
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div ref={boxRef} className={`nb-tip ${dark ? "nb-tip-dark" : ""}`} style={{ left: pos.left, top: pos.top }} role="tooltip">
      <div className="nb-tip-head">{tip.head}</div>
      {tip.body && <div className="nb-tip-body">{tip.body}</div>}
    </div>,
    document.body,
  );
}
