import { useEffect, useState, useCallback, useRef } from "react";

const PAGE_GAP = 46;

export default function PageBreaksOverlay({ editorRef, darkMode }) {
  const [breaks, setBreaks] = useState([]);
  const rafRef = useRef(0);

  const recompute = useCallback(() => {
    const ed = editorRef?.current;
    const col = ed?.parentElement?.parentElement;
    if (!ed || !col) {
      setBreaks([]);
      return;
    }
    const view = col.getAttribute("data-nb-view") || "print";
    const pageH = parseInt(col.style.getPropertyValue("--nb-page-height") || "0", 10);
    const children = Array.from(ed.children);
    children.forEach((el) => {
      if (el.hasAttribute("data-nb-page-end")) el.removeAttribute("data-nb-page-end");
    });

    if (view === "web" || !pageH || pageH < 200) {
      setBreaks([]);
      return;
    }

    const list = [];
    let nextBreak = pageH;

    if (children.length > 0) {
      for (let i = 0; i < children.length; i++) {
        const el = children[i];
        const bottom = el.offsetTop + el.offsetHeight;
        if (bottom >= nextBreak && i < children.length - 1) {
          el.setAttribute("data-nb-page-end", "1");
          const gapCenter = el.offsetTop + el.offsetHeight + PAGE_GAP / 2;
          list.push({ page: list.length + 2, top: gapCenter });
          nextBreak = el.offsetTop + el.offsetHeight + PAGE_GAP + pageH;
        }
      }
    } else {
      const totalH = ed.scrollHeight || ed.offsetHeight || 0;
      const count = Math.floor(totalH / pageH);
      for (let i = 1; i <= count; i++) {
        list.push({ page: i + 1, top: i * pageH });
      }
    }

    setBreaks((prev) => {
      if (
        prev.length === list.length &&
        prev.every((p, idx) => p.page === list[idx].page && Math.abs(p.top - list[idx].top) < 2)
      ) {
        return prev;
      }
      return list;
    });
  }, [editorRef]);

  useEffect(() => {
    const ed = editorRef?.current;
    if (!ed) return;
    const schedule = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(recompute);
    };
    recompute();
    const ro = new ResizeObserver(schedule);
    ro.observe(ed);
    window.addEventListener("nb:layout-changed", schedule);
    return () => {
      cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      window.removeEventListener("nb:layout-changed", schedule);
    };
  }, [editorRef, recompute]);

  if (!breaks.length) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 3,
        overflow: "hidden",
      }}
    >
      {breaks.map((b) => (
        <div
          key={b.page}
          style={{
            position: "absolute",
            left: "-2.4rem",
            right: 0,
            top: b.top,
            transform: "translateY(-50%)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "4px 0",
          }}
        >
          <div
            style={{
              flex: 1,
              height: 0,
              borderTop: darkMode
                ? "2px dashed rgba(148, 163, 184, 0.45)"
                : "2px dashed rgba(100, 116, 139, 0.45)",
            }}
          />
          <span
            style={{
              padding: "2px 10px",
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.02em",
              background: darkMode ? "#1e293b" : "#f1f5f9",
              color: darkMode ? "#cbd5e1" : "#475569",
              border: darkMode
                ? "1px solid rgba(148, 163, 184, 0.3)"
                : "1px solid rgba(148, 163, 184, 0.45)",
              boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
              whiteSpace: "nowrap",
            }}
          >
            Page {b.page}
          </span>
          <div
            style={{
              flex: 1,
              height: 0,
              borderTop: darkMode
                ? "2px dashed rgba(148, 163, 184, 0.45)"
                : "2px dashed rgba(100, 116, 139, 0.45)",
            }}
          />
        </div>
      ))}
    </div>
  );
}
