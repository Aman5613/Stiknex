import { useEffect, useState, useRef } from "react";
import { shapeSvg, SHAPES } from "./ribbon/ribbonGraphics";

const LINE_IDS = new Set(["line", "arrow", "darrow"]);

function buildDrawnSvg(id, fill, stroke, w, h, dx, dy) {
  if (LINE_IDS.has(id)) {
    const pad = 10;
    const W = Math.max(24, Math.round(w));
    const H = Math.max(24, Math.round(h));
    const x1 = dx >= 0 ? pad : W - pad;
    const y1 = dy >= 0 ? pad : H - pad;
    const x2 = dx >= 0 ? W - pad : pad;
    const y2 = dy >= 0 ? H - pad : pad;
    if (id === "line") {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/></svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="${stroke}"/></marker></defs><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="3" stroke-linecap="round" marker-end="url(#a)"${id === "darrow" ? ' marker-start="url(#a)"' : ""}/></svg>`;
  }
  const W = Math.max(20, Math.round(w));
  const H = Math.max(20, Math.round(h));
  const base = shapeSvg(id, fill, stroke);
  return base
    .replace(/viewBox="0 0 100 100"/, 'viewBox="0 0 100 100" preserveAspectRatio="none"')
    .replace(/width="\d+" height="\d+"/, `width="${W}" height="${H}"`);
}

export default function ShapeDrawOverlay({ pendingShape, paperAreaRef, onComplete, onCancel }) {
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);

  useEffect(() => {
    if (!pendingShape) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setDrag(null);
        dragRef.current = null;
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingShape, onCancel]);

  if (!pendingShape) return null;

  const shapeLabel = SHAPES.find(([sid]) => sid === pendingShape.id)?.[1] || pendingShape.id;

  const getLocal = (e) => {
    const rect = paperAreaRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pt = getLocal(e);
    const next = { startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y, clientX: e.clientX, clientY: e.clientY, shift: e.shiftKey };
    dragRef.current = next;
    setDrag(next);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const pt = getLocal(e);
    const next = { ...dragRef.current, curX: pt.x, curY: pt.y, shift: e.shiftKey };
    dragRef.current = next;
    setDrag(next);
  };

  const finishDrag = (e) => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    setDrag(null);

    let dx = d.curX - d.startX;
    let dy = d.curY - d.startY;
    if (d.shift && !LINE_IDS.has(pendingShape.id)) {
      const side = Math.max(Math.abs(dx), Math.abs(dy));
      dx = dx < 0 ? -side : side;
      dy = dy < 0 ? -side : side;
    }

    const isClick = Math.abs(dx) < 8 && Math.abs(dy) < 8;
    const w = isClick ? (LINE_IDS.has(pendingShape.id) ? 180 : 120) : Math.max(24, Math.round(Math.abs(dx)));
    const h = isClick ? (LINE_IDS.has(pendingShape.id) ? 28 : 120) : Math.max(24, Math.round(Math.abs(dy)));

    const svg = isClick
      ? shapeSvg(pendingShape.id, pendingShape.fill, pendingShape.stroke)
      : buildDrawnSvg(pendingShape.id, pendingShape.fill, pendingShape.stroke, w, h, dx, dy);

    onComplete({
      svg,
      width: w,
      height: h,
      alt: pendingShape.id,
      clientX: d.clientX ?? e.clientX,
      clientY: d.clientY ?? e.clientY,
    });
  };

  let box = null;
  if (drag) {
    let dx = drag.curX - drag.startX;
    let dy = drag.curY - drag.startY;
    if (drag.shift && !LINE_IDS.has(pendingShape.id)) {
      const side = Math.max(Math.abs(dx), Math.abs(dy));
      dx = dx < 0 ? -side : side;
      dy = dy < 0 ? -side : side;
    }
    const left = dx >= 0 ? drag.startX : drag.startX + dx;
    const top = dy >= 0 ? drag.startY : drag.startY + dy;
    const w = Math.max(16, Math.abs(dx));
    const h = Math.max(16, Math.abs(dy));
    const previewSvg = buildDrawnSvg(pendingShape.id, pendingShape.fill, pendingShape.stroke, w, h, dx, dy);
    box = { left, top, w, h, src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewSvg)}` };
  }

  return (
    <div
      role="presentation"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={() => { dragRef.current = null; setDrag(null); onCancel(); }}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 45,
        cursor: "crosshair",
        touchAction: "none",
        userSelect: "none",
      }}
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: "sticky",
          top: 10,
          margin: "10px auto 0",
          width: "fit-content",
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "5px 12px",
          borderRadius: 999,
          background: "rgba(15, 23, 42, 0.88)",
          color: "#f8fafc",
          fontSize: 12,
          fontWeight: 500,
          boxShadow: "0 4px 14px rgba(0,0,0,0.22)",
          pointerEvents: "auto",
          cursor: "default",
        }}
      >
        <span>+ Drag on page to draw {shapeLabel} (Esc to cancel)</span>
        <button
          type="button"
          onClick={onCancel}
          style={{
            border: 0,
            background: "rgba(255,255,255,0.16)",
            color: "#fff",
            borderRadius: 999,
            padding: "2px 8px",
            fontSize: 11,
            cursor: "pointer",
          }}
        >
          Cancel
        </button>
      </div>

      {box && (
        <div
          style={{
            position: "absolute",
            left: box.left,
            top: box.top,
            width: box.w,
            height: box.h,
            border: "1.5px dashed #4f5cff",
            pointerEvents: "none",
          }}
        >
          <img
            src={box.src}
            alt=""
            style={{ width: "100%", height: "100%", display: "block", opacity: 0.9 }}
          />
        </div>
      )}
    </div>
  );
}
