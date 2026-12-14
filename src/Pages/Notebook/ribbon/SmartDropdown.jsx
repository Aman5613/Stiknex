import { useLayoutEffect, useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";

/**
 * Portal dropdown that always stays on screen.
 * - Opens below the anchor; if there is not enough room below it flips above.
 * - Aligns to the anchor's left; if it would overflow the right edge it shifts left (or right-aligns).
 * - If it is still taller than the free space it becomes scrollable (max-height = available space).
 * Re-measures on scroll / resize / content size change, closes on outside click or Escape.
 */
export default function SmartDropdown({ anchorRef, open, onClose, children, className = "", dark = false, minWidth = 0, width }) {
  const boxRef = useRef(null);
  const [pos, setPos] = useState({ left: -9999, top: -9999, maxHeight: 400, ready: false, placement: "bottom" });

  const measure = () => {
    const a = anchorRef?.current;
    const b = boxRef.current;
    if (!a || !b) return;
    const ar = a.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const gap = 6, pad = 8;
    const bw = Math.min(b.scrollWidth || b.offsetWidth, vw - pad * 2);
    const bh = b.scrollHeight || b.offsetHeight;
    const spaceBelow = vh - ar.bottom - gap - pad;
    const spaceAbove = ar.top - gap - pad;
    const placeTop = bh > spaceBelow && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, placeTop ? spaceAbove : spaceBelow);
    const h = Math.min(bh, maxHeight);
    let left = ar.left;
    if (left + bw > vw - pad) left = ar.right - bw;           // flip to the left side
    left = Math.max(pad, Math.min(left, vw - bw - pad));      // clamp inside the screen
    const top = placeTop ? ar.top - gap - h : ar.bottom + gap;
    setPos({ left, top: Math.max(pad, top), maxHeight, ready: true, placement: placeTop ? "top" : "bottom" });
  };

  useLayoutEffect(() => { if (open) { setPos((p) => ({ ...p, ready: false })); measure(); } /* eslint-disable-next-line */ }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const on = () => measure();
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, true);
    window.visualViewport?.addEventListener("resize", on);
    let ro;
    if (typeof ResizeObserver !== "undefined" && boxRef.current) { ro = new ResizeObserver(on); ro.observe(boxRef.current); }
    const down = (e) => {
      if (boxRef.current?.contains(e.target) || anchorRef?.current?.contains(e.target)) return;
      onClose?.();
    };
    const key = (e) => { if (e.key === "Escape") onClose?.(); };
    document.addEventListener("mousedown", down, true);
    document.addEventListener("touchstart", down, true);
    document.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("scroll", on, true);
      window.visualViewport?.removeEventListener("resize", on);
      ro?.disconnect();
      document.removeEventListener("mousedown", down, true);
      document.removeEventListener("touchstart", down, true);
      document.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div
      ref={boxRef}
      className={`nb-dd ${dark ? "nb-dd-dark" : ""} ${className}`}
      data-placement={pos.placement}
      style={{ position: "fixed", left: pos.left, top: pos.top, maxHeight: pos.maxHeight, minWidth, width, visibility: pos.ready ? "visible" : "hidden", zIndex: 100000 }}
      onMouseDown={(e) => { if (!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) e.preventDefault(); }}
    >
      {children}
    </div>,
    document.body,
  );
}
