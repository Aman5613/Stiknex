// Keeps fixed bottom bars (Notepad dock, Sticky quick-note bar) above Chrome's bottom toolbar / keyboard.
// Newer Chrome builds (bottom address bar, edge-to-edge) can leave `bottom: 0` elements under the browser UI.
// We measure the real visible area with visualViewport and expose it as CSS variables:
//   --vv-bottom : px hidden below the visible viewport (toolbar / keyboard)
//   --app-h     : px height of the visible viewport
export function initViewportInsets() {
  if (typeof window === "undefined" || window.__stiknexVV) return;
  window.__stiknexVV = true;
  const root = document.documentElement;
  let raf = 0;
  const apply = () => {
    raf = 0;
    const vv = window.visualViewport;
    const layoutH = window.innerHeight;
    const visH = vv ? vv.height : layoutH;
    const top = vv ? vv.offsetTop : 0;
    const hidden = Math.max(0, Math.round(layoutH - visH - top));
    // Ignore tiny rounding noise; cap so a bug can never push bars off-screen.
    root.style.setProperty("--vv-bottom", `${hidden > 2 ? Math.min(hidden, 600) : 0}px`);
    root.style.setProperty("--app-h", `${Math.round(visH)}px`);
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(apply); };
  apply();
  window.visualViewport?.addEventListener("resize", schedule);
  window.visualViewport?.addEventListener("scroll", schedule);
  window.addEventListener("resize", schedule);
  window.addEventListener("orientationchange", schedule);
  window.addEventListener("focusin", schedule);
  window.addEventListener("focusout", () => setTimeout(schedule, 150));
}
