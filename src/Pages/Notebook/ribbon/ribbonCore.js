// Shared helpers for ribbon actions: selection, insertion, block helpers, persisted state, layout/design application.
import { insertHtmlAtCursor } from "../notebookClipboard";

const KEY = "stiknex_nb_ribbon_v1";
const DEFAULT_STATE = {
  layout: { size: "full", orientation: "portrait", margins: "normal", columns: 1, lineNumbers: false, hyphen: false, zoom: 100, view: "print", ruler: false, grid: false, pageColor: "", pageBorder: "none", pageBorderColor: "#64748b", watermark: "", sideScroll: false },
  design: { theme: "", set: "default", colors: "", fonts: "", spacing: "default", imgFx: "none" },
  merge: { mode: "normal", fields: [], rows: [], index: 0, preview: false, highlight: true, skipEmpty: "" },
  sources: [], snippets: [], macros: [], citeStyle: "APA", accent: "#4f5cff", borderColor: "#64748b", savedDefault: null,
};

let cache = null;
export function getState() {
  if (cache) return cache;
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { s = {}; }
  if (!s._lnReset) {
    s = { ...s, _lnReset: 1, layout: { ...(s.layout || {}), lineNumbers: false } };
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
  }
  cache = { ...DEFAULT_STATE, ...s, layout: { ...DEFAULT_STATE.layout, ...(s.layout || {}) }, design: { ...DEFAULT_STATE.design, ...(s.design || {}) }, merge: { ...DEFAULT_STATE.merge, ...(s.merge || {}) } };
  return cache;
}
export function setState(patch) {
  const cur = getState();
  cache = { ...cur, ...patch, layout: { ...cur.layout, ...(patch.layout || {}) }, design: { ...cur.design, ...(patch.design || {}) }, merge: { ...cur.merge, ...(patch.merge || {}) } };
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* quota */ }
  return cache;
}

// ---------- selection ----------
let saved = null;
export function rememberSelection(editor) {
  const sel = window.getSelection();
  if (sel && sel.rangeCount && editor && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) saved = sel.getRangeAt(0).cloneRange();
}
export function restoreSelection(editor) {
  if (!editor) return null;
  const sel = window.getSelection();
  const live = sel && sel.rangeCount && editor.contains(sel.getRangeAt(0).commonAncestorContainer);
  if (!live) {
    editor.focus({ preventScroll: true });
    if (saved && editor.contains(saved.commonAncestorContainer)) { sel.removeAllRanges(); sel.addRange(saved); }
    else { const r = document.createRange(); r.selectNodeContents(editor); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
  }
  return sel.rangeCount ? sel.getRangeAt(0) : null;
}
export const selectedText = (editor) => { restoreSelection(editor); return window.getSelection().toString(); };
export const hasSelection = (editor) => { const r = restoreSelection(editor); return !!(r && !r.collapsed); };

export function insertHTML(ctx, html) {
  const ed = ctx.editor();
  if (!ed) return;
  restoreSelection(ed);
  ed.focus({ preventScroll: true });
  let ok = false;
  try { ok = document.execCommand("insertHTML", false, html); } catch { ok = false; }
  if (!ok) insertHtmlAtCursor(ed, html);
  ctx.changed();
}
export function insertText(ctx, text) {
  const ed = ctx.editor(); if (!ed) return;
  restoreSelection(ed); ed.focus({ preventScroll: true });
  document.execCommand("insertText", false, text);
  ctx.changed();
}
export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const uid = (p = "nb") => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Wrap the selected content in a span with inline CSS (keeps undo, keeps inner formatting). */
export function styleSelection(ctx, css, { toggleProp } = {}) {
  const ed = ctx.editor(); if (!ed) return false;
  const r = restoreSelection(ed);
  if (!r) { ctx.toast("Click inside the note first."); return false; }
  if (r.collapsed) {
    const sp = document.createElement("span"); sp.setAttribute("style", css);
    const z = document.createTextNode("\u200B"); sp.appendChild(z);
    r.insertNode(sp);
    const nr = document.createRange(); nr.setStart(z, 1); nr.collapse(true);
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(nr);
    rememberSelection(ed); ctx.changed(); return true;
  }
  if (toggleProp) {
    const anc = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
    const hit = anc && anc.closest && anc.closest(`span[style*="${toggleProp}"]`);
    if (hit && ed.contains(hit)) { hit.style.removeProperty(toggleProp); if (!hit.getAttribute("style")) { while (hit.firstChild) hit.parentNode.insertBefore(hit.firstChild, hit); hit.remove(); } ctx.changed(); return true; }
  }
  const box = document.createElement("div");
  box.appendChild(r.cloneContents());
  insertHTML(ctx, `<span style="${css}">${box.innerHTML}</span>`);
  return true;
}

// ---------- blocks ----------
export const BLOCK_SEL = "p,div:not(.nb-table-container):not([data-nb-skip]),li,h1,h2,h3,h4,h5,h6,blockquote,pre,td,th";
export function selectedBlocks(editor) {
  const r = restoreSelection(editor);
  if (!r) return [];
  const leaf = [...editor.querySelectorAll(BLOCK_SEL)].filter((b) => !b.querySelector(BLOCK_SEL) && r.intersectsNode(b));
  if (leaf.length) return leaf;
  document.execCommand("formatBlock", false, "p");
  const r2 = window.getSelection().getRangeAt(0);
  return [...editor.querySelectorAll(BLOCK_SEL)].filter((b) => !b.querySelector(BLOCK_SEL) && r2.intersectsNode(b));
}
export const closestIn = (editor, tagSel) => {
  const r = restoreSelection(editor); if (!r) return null;
  const n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
  const hit = n && n.closest(tagSel);
  return hit && editor.contains(hit) ? hit : null;
};

/** Apply fn(textSegment)->newText to each text node piece inside the selection (keeps formatting + undo). */
export function mapSelectionText(ctx, fn) {
  const ed = ctx.editor(); if (!ed) return;
  const r = restoreSelection(ed);
  if (!r || r.collapsed) { ctx.toast("Select some text first."); return; }
  const segs = [];
  const walker = document.createTreeWalker(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!r.intersectsNode(n)) continue;
    const s = n === r.startContainer ? r.startOffset : 0;
    const e = n === r.endContainer ? r.endOffset : n.nodeValue.length;
    if (e > s) segs.push({ n, s, e });
  }
  if (!segs.length && r.startContainer.nodeType === 3) segs.push({ n: r.startContainer, s: r.startOffset, e: r.endOffset });
  const sel = window.getSelection();
  for (let i = segs.length - 1; i >= 0; i--) {
    const { n: node, s, e } = segs[i];
    const rr = document.createRange(); rr.setStart(node, s); rr.setEnd(node, e);
    sel.removeAllRanges(); sel.addRange(rr);
    document.execCommand("insertText", false, fn(node.nodeValue.slice(s, e), i === 0));
  }
  ctx.changed();
}

// ---------- layout / design ----------
const SIZES = { a4: [794, 1123], letter: [816, 1056], legal: [816, 1344], a5: [559, 794], a3: [1123, 1587], b5: [665, 945], executive: [696, 1008] };
const MARGINS = { normal: [96, 96], narrow: [48, 48], moderate: [72, 96], wide: [192, 96], mirrored: [120, 96] };
export const pageDims = (L) => { const d = SIZES[L.size]; if (!d) return null; return L.orientation === "landscape" ? [d[1], d[0]] : d; };


// ---------- page colour (works in every page size, view and light/dark mode) ----------
function parseColor(c) {
  if (!c) return null;
  const el = document.createElement("span"); el.style.color = c; if (!el.style.color) return null;
  document.body.appendChild(el); const rgb = getComputedStyle(el).color; el.remove();
  const m = rgb.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : null;
}
const luminance = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
export function paintPage(editor, bg) {
  const col = editor?.parentElement?.parentElement; if (!col) return;
  const area = col.parentElement;
  col.style.removeProperty("--nb-page-bg");
  col.removeAttribute("data-nb-pagebg");
  if (area) {
    if (bg) { area.style.setProperty("--nb-page-bg", bg); area.setAttribute("data-nb-pagebg", "1"); }
    else { area.style.removeProperty("--nb-page-bg"); area.removeAttribute("data-nb-pagebg"); }
  }
  const rgb = parseColor(bg);
  const lum = rgb ? luminance(rgb) : null;
  col.setAttribute("data-nb-bg-tone", lum == null ? "" : lum < 0.45 ? "dark" : "light");
}

export function applyLayout(editor, L) {
  if (!editor) return;
  const col = editor.parentElement?.parentElement;
  const area = col?.parentElement;
  if (!col) return;
  const narrow = window.innerWidth < 700;
  const dims = pageDims(L);
  const web = L.view === "web";
  if (dims && !web) {
    col.style.setProperty("--nb-writing-width", `${dims[0]}px`);
    col.style.setProperty("--nb-page-height", `${dims[1]}px`);
    col.setAttribute("data-nb-sheet", "1");
    col.style.minHeight = "";
  } else {
    col.style.setProperty("--nb-writing-width", "100%");
    if (!web) col.style.setProperty("--nb-page-height", "1123px");
    else col.style.removeProperty("--nb-page-height");
    col.removeAttribute("data-nb-sheet");
    col.style.minHeight = "";
  }
  const hasCustomMargin = L.margins && L.margins !== "normal";
  const [mx, my] = MARGINS[L.margins] || (typeof L.margins === "string" && L.margins.startsWith("c:") ? L.margins.slice(2).split(",").map(Number) : [24, 12]);
  if (dims && !web && !narrow && hasCustomMargin) { col.style.paddingLeft = `${mx}px`; col.style.paddingRight = `${mx}px`; col.style.paddingTop = `${Math.min(my, 24)}px`; col.style.paddingBottom = `${Math.min(my, 24)}px`; }
  else { ["paddingLeft", "paddingRight", "paddingTop", "paddingBottom"].forEach((p) => { col.style[p] = ""; }); }
  editor.style.columnCount = L.columns > 1 ? String(L.columns) : "";
  editor.style.columnGap = L.columns > 1 ? "2.2em" : "";
  editor.style.columnRule = L.columns > 1 ? "1px solid rgba(127,127,127,.35)" : "";
  col.setAttribute("data-nb-view", L.view);
  col.setAttribute("data-nb-lineno", L.lineNumbers ? "1" : "0");
  col.setAttribute("data-nb-grid", L.grid ? "1" : "0");
  col.setAttribute("data-nb-ruler", L.ruler ? "1" : "0");
  col.setAttribute("data-nb-border", L.pageBorder || "none");
  col.style.setProperty("--nb-border-color", L.pageBorderColor || "#64748b");
  col.setAttribute("data-nb-wm", L.watermark ? "1" : "0");
  col.style.setProperty("--nb-wm-text", JSON.stringify(L.watermark || ""));
  editor.style.hyphens = L.hyphen ? "auto" : "";
  editor.setAttribute("lang", editor.getAttribute("lang") || "en");
  col.style.zoom = L.zoom && L.zoom !== 100 ? String(L.zoom / 100) : "";
  if (area) area.setAttribute("data-nb-side", L.sideScroll ? "1" : "0");
  window.dispatchEvent(new CustomEvent("nb:layout-changed"));
}

const THEMES = {
  office: { h: "#1f3864", link: "#2563eb", bg: "#ffffff", hf: "" },
  slate: { h: "#334155", link: "#0ea5e9", bg: "#f1f5f9", hf: "" },
  sepia: { h: "#7c4a1e", link: "#b45309", bg: "#f6efdc", hf: "Georgia, serif" },
  forest: { h: "#14532d", link: "#15803d", bg: "#f0fdf4", hf: "" },
  ocean: { h: "#0c4a6e", link: "#0284c7", bg: "#ecfeff", hf: "" },
  rose: { h: "#9f1239", link: "#e11d48", bg: "#fff1f2", hf: "" },
  midnight: { h: "#a5b4fc", link: "#818cf8", bg: "#111827", hf: "" },
};
const COLORSETS = { blue: "#1d4ed8", green: "#15803d", orange: "#c2410c", purple: "#7e22ce", red: "#b91c1c", mono: "#111827" };
const FONTSETS = { serif: ["Georgia, serif", "Georgia, serif"], sans: ["Arial, Helvetica, sans-serif", "Arial, Helvetica, sans-serif"], mix: ["Georgia, serif", "Verdana, sans-serif"], mono: ["Consolas, monospace", "Consolas, monospace"] };
const SETS = { default: "", classic: "serif", modern: "modern", minimal: "minimal", elegant: "elegant", bold: "bold" };
const SPACING = { tight: "0", compact: "0.25em", default: "", open: "0.9em", relaxed: "1.4em" };

export function applyDesign(editor, D, L) {
  const col = editor?.parentElement?.parentElement;
  if (!col) return;
  const T = THEMES[D.theme];
  const set = (k, v) => (v ? col.style.setProperty(k, v) : col.style.removeProperty(k));
  set("--nb-h-color", COLORSETS[D.colors] || T?.h);
  set("--nb-link-color", COLORSETS[D.colors] || T?.link);
  paintPage(editor, L.pageColor || T?.bg || "");
  let fs = FONTSETS[D.fonts];
  if (!fs && typeof D.fonts === "string" && D.fonts.startsWith("api:")) {
    const [slug, name] = D.fonts.slice(4).split("|");
    if (/^[a-z0-9-]+$/.test(slug) && name) {
      const id = `nb-fontapi-${slug}`;
      if (!document.getElementById(id)) { const l = document.createElement("link"); l.id = id; l.rel = "stylesheet"; l.href = `/font-api/css?c=sx-${slug}-400,sx-${slug}-700`; document.head.appendChild(l); }
      const f = `'${name.replace(/[^\w .-]/g, "")}', sans-serif`; fs = [f, f];
    }
  }
  set("--nb-h-font", fs ? fs[0] : T?.hf);
  set("--nb-b-font", fs ? fs[1] : "");
  if (fs?.[1]) editor.style.fontFamily = fs[1];
  else if (T?.hf) editor.style.fontFamily = T.hf;
  else editor.style.fontFamily = "";
  set("--nb-p-gap", SPACING[D.spacing]);
  col.setAttribute("data-nb-set", SETS[D.set] || "");
  col.setAttribute("data-nb-imgfx", D.imgFx || "none");
  col.setAttribute("data-nb-dark-theme", D.theme === "midnight" && !L.pageColor ? "1" : "0");
}
export { THEMES, COLORSETS };
