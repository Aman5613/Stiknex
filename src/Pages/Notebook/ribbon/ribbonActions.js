// Ribbon actions part 1: File, Home, Insert, Design, Layout, View, Help. (References/Mailings/Review live in ribbonDocTools.js)
import { getState, setState, rememberSelection, restoreSelection, hasSelection, selectedText, insertHTML, insertText, esc, uid, styleSelection, selectedBlocks, closestIn, mapSelectionText, applyLayout, applyDesign, pageDims } from "./ribbonCore";
import { SHAPES, shapeSvg, solidSvg, smartArtSvg, chartSvg, svgImg } from "./ribbonGraphics";
import { handleRichClipboardPaste, processRichHtml, normalizePastedLists, tsvToHtmlTable } from "../notebookClipboard";
import { plainTextToHtml, htmlToPlainText, toggleTodoSelection } from "../notebookEditorUtils";
import { DOC_ACTIONS } from "./ribbonDocTools";

const exec = (c, v = null) => { try { return document.execCommand(c, false, v); } catch { return false; } };
import { chartSvgX, smartArtSvgX, solidSvgX, PALETTES } from "./ribbonGraphics2";
const A = {};
const px = (n) => `${n}px`;

// ===================== FILE =====================
const pageCss = (L, D) => {
  const d = pageDims(L); const size = d ? `${Math.round(d[0] / 96 * 25.4)}mm ${Math.round(d[1] / 96 * 25.4)}mm` : "A4";
  const mm = { normal: "25.4mm", narrow: "12.7mm", moderate: "19mm", wide: "25.4mm 50mm", mirrored: "25.4mm 30mm" }[L.margins] || "25.4mm";
  return `@page{size:${size};margin:${typeof L.margins === "string" && L.margins.startsWith("c:") ? L.margins.slice(2).split(",").map((n) => `${Math.round(n / 96 * 25.4)}mm`).reverse().join(" ") : mm};@bottom-center{content:counter(page)}}`;
};
export function buildStandaloneHtml(ctx, { forPrint = false } = {}) {
  const ed = ctx.editor(); const { layout: L, design: D } = getState();
  const clone = ed.cloneNode(true);
  clone.querySelectorAll("[data-nb-skip],.nb-resize-handle").forEach((n) => n.remove());
  clone.removeAttribute("contenteditable");
  const title = esc(ctx.hooks.getTitle?.() || "Stiknex note");
  const wm = L.watermark ? `<div class="wm">${esc(L.watermark)}</div>` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
${pageCss(L, D)}
body{font-family:${ed.style.fontFamily || "Inter,Arial,sans-serif"};font-size:${ed.style.fontSize || "16px"};line-height:1.6;color:#111;margin:0;padding:${forPrint ? "0" : "32px"};background:${L.pageColor || "#fff"}}
img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:6px 10px}blockquote{border-left:4px solid #cbd5e1;margin:1em 0;padding:.2em 1em;color:#475569}
.nb-page-break{break-after:page;page-break-after:always;height:0;border:0}.nb-hdr{position:fixed;top:0;left:0;right:0;font-size:12px;color:#555}.nb-ftr{position:fixed;bottom:0;left:0;right:0;font-size:12px;color:#555}
.wm{position:fixed;top:45%;left:0;right:0;text-align:center;font-size:90px;font-weight:800;color:rgba(0,0,0,.07);transform:rotate(-30deg);pointer-events:none;z-index:-1}
.nb-todo-item input{margin-right:6px}code{background:#eef;padding:1px 4px;border-radius:4px}
${L.pageBorder && L.pageBorder !== "none" ? `body::before{content:"";position:fixed;inset:6mm;border:${L.pageBorder === "double" ? "4px double" : L.pageBorder === "dashed" ? "2px dashed" : "2px solid"} ${L.pageBorderColor};pointer-events:none}` : ""}
${L.columns > 1 ? `.content{column-count:${L.columns};column-gap:2em}` : ""}
</style></head><body>${wm}<div class="content">${clone.innerHTML}</div></body></html>`;
}
const download = (name, mime, data) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const fname = (ctx, ext) => `${(ctx.hooks.getTitle?.() || "stiknex-note").replace(/[^\w\- ]+/g, "").trim() || "note"}.${ext}`;
function htmlToMd(html) {
  const d = document.createElement("div"); d.innerHTML = html;
  const walk = (n, ctxl = {}) => {
    if (n.nodeType === 3) return n.nodeValue;
    if (n.nodeType !== 1) return "";
    const t = n.tagName.toLowerCase(); const kids = () => [...n.childNodes].map((c) => walk(c, ctxl)).join("");
    if (/^h[1-6]$/.test(t)) return `\n\n${"#".repeat(+t[1])} ${kids().trim()}\n\n`;
    if (t === "p" || t === "div") return `\n${kids()}\n`;
    if (t === "br") return "\n"; if (t === "hr") return "\n\n---\n\n";
    if (t === "b" || t === "strong") return `**${kids()}**`; if (t === "i" || t === "em") return `*${kids()}*`;
    if (t === "s" || t === "del" || t === "strike") return `~~${kids()}~~`; if (t === "code") return `\`${kids()}\``;
    if (t === "pre") return `\n\`\`\`\n${n.textContent}\n\`\`\`\n`;
    if (t === "a") return `[${kids()}](${n.getAttribute("href") || ""})`;
    if (t === "img") return `![${n.getAttribute("alt") || ""}](${(n.getAttribute("src") || "").startsWith("data:") ? "image" : n.getAttribute("src")})`;
    if (t === "blockquote") return `\n> ${kids().trim().replace(/\n/g, "\n> ")}\n`;
    if (t === "ul") return `\n${[...n.children].map((li) => `- ${walk(li, ctxl).trim()}`).join("\n")}\n`;
    if (t === "ol") return `\n${[...n.children].map((li, i) => `${i + 1}. ${walk(li, ctxl).trim()}`).join("\n")}\n`;
    if (t === "table") return `\n${[...n.rows].map((r, i) => `| ${[...r.cells].map((c) => c.textContent.trim()).join(" | ")} |${i === 0 ? `\n|${[...r.cells].map(() => " --- |").join("")}` : ""}`).join("\n")}\n`;
    return kids();
  };
  return walk(d).replace(/\n{3,}/g, "\n\n").trim();
}
A.print = (ctx) => { const w = window.open("", "_blank"); if (!w) return ctx.toast("Allow pop-ups to print."); w.document.write(buildStandaloneHtml(ctx, { forPrint: true })); w.document.close(); w.focus(); setTimeout(() => w.print(), 500); };
A.exportPdf = A.print;
A.exportDoc = (ctx) => download(fname(ctx, "doc"), "application/msword", `﻿${buildStandaloneHtml(ctx)}`);
A.exportHtml = (ctx) => download(fname(ctx, "html"), "text/html", buildStandaloneHtml(ctx));
A.exportMd = (ctx) => download(fname(ctx, "md"), "text/markdown", htmlToMd(ctx.editor().innerHTML));
A.exportTxt = (ctx) => download(fname(ctx, "txt"), "text/plain", htmlToPlainText(ctx.editor().innerHTML));
A.copyAsHtml = async (ctx) => { await navigator.clipboard.writeText(ctx.editor().innerHTML); ctx.toast("HTML copied."); };
A.composeMail = (ctx) => ctx.openDialog("compose");
A.composeMail2 = A.composeMail;
A.properties = (ctx) => ctx.openDialog("properties");
A.properties2 = A.properties;

// ===================== HOME: clipboard / font =====================
A.paste = async (ctx) => {
  const ed = ctx.editor(); restoreSelection(ed);
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      if (item.types.includes("text/html")) { const h = await (await item.getType("text/html")).text(); const text = item.types.includes("text/plain") ? await (await item.getType("text/plain")).text() : ""; insertHTML(ctx, normalizePastedLists(await processRichHtml(h), text, ed)); return; }
      if (item.types.includes("text/plain")) { insertHTML(ctx, plainTextToHtml(await (await item.getType("text/plain")).text())); return; }
    }
  } catch { try { insertText(ctx, await navigator.clipboard.readText()); } catch { ctx.toast("Browser blocked clipboard access. Use Ctrl+V."); } }
};
A.pastePlain = async (ctx) => { try { insertText(ctx, await navigator.clipboard.readText()); } catch { ctx.toast("Browser blocked clipboard access. Use Ctrl+Shift+V."); } };
A.pasteHtml = async (ctx) => { try { insertText(ctx, await navigator.clipboard.readText()); } catch { ctx.toast("Clipboard blocked."); } };
A.cut = (ctx) => { restoreSelection(ctx.editor()); exec("cut"); ctx.changed(); };
A.copy = (ctx) => { restoreSelection(ctx.editor()); exec("copy"); ctx.toast("Copied"); };
A.todo = (ctx) => { const ed = ctx.editor(); if (!ed) return; restoreSelection(ed); toggleTodoSelection(ed); ctx.changed(); };
let painter = null;
A.formatPainter = (ctx) => {
  const ed = ctx.editor(); const r = restoreSelection(ed);
  if (painter) { painter(); return; }
  const n = r && (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement); if (!n) return;
  const cs = getComputedStyle(n);
  const css = `font-family:${cs.fontFamily};font-size:${cs.fontSize};font-weight:${cs.fontWeight};font-style:${cs.fontStyle};color:${cs.color};text-decoration:${cs.textDecorationLine};background-color:${cs.backgroundColor}`;
  ctx.toast("Format Painter on: now select the text to format."); ctx.setToggle("formatPainter", true);
  const done = () => { document.removeEventListener("mouseup", up, true); painter = null; ctx.setToggle("formatPainter", false); };
  const up = () => setTimeout(() => { const s = window.getSelection(); if (s && s.rangeCount && !s.isCollapsed && ed.contains(s.anchorNode)) { styleSelection(ctx, css); done(); } }, 20);
  document.addEventListener("mouseup", up, true); painter = done;
};
const sizeOf = () => { const s = window.getSelection(); const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); return n ? parseFloat(getComputedStyle(n).fontSize) || 16 : 16; };
const setSize = (ctx, v) => {
  const ed = ctx.editor(); if (!ed) return;
  if (!hasSelection(ed)) {
    styleSelection(ctx, `font-size:${px(v)}`);
    ctx.refresh();
    return;
  }
  exec("fontSize", "7");
  ed.querySelectorAll('font[size="7"]').forEach((f) => { const s = document.createElement("span"); s.style.fontSize = px(v); while (f.firstChild) s.appendChild(f.firstChild); f.replaceWith(s); });
  ctx.changed(); ctx.refresh();
};
A.size = (ctx, v) => setSize(ctx, +v);
A.sizeCustom = async (ctx) => { const r = await ctx.form({ title: "Font size", fields: [{ key: "v", label: "Size (px)", type: "number", default: Math.round(sizeOf()) }] }); if (r) setSize(ctx, +r.v); };
const STEPS = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72, 96];
A.growFont = (ctx) => { const c = sizeOf(); setSize(ctx, STEPS.find((s) => s > c + 0.5) || c + 4); };
A.shrinkFont = (ctx) => { const c = sizeOf(); setSize(ctx, [...STEPS].reverse().find((s) => s < c - 0.5) || Math.max(6, c - 2)); };
A.case = (ctx, k) => mapSelectionText(ctx, (t, first) => ({ lower: t.toLowerCase(), upper: t.toUpperCase(), title: t.toLowerCase().replace(/(^|[\s\-(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()), toggle: [...t].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(""), sentence: t.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/^(\p{L})/u, (m) => (first ? m.toUpperCase() : m)) }[k] || t));
A.clearAll = (ctx) => { const ed = ctx.editor(); restoreSelection(ed); exec("removeFormat"); ed.querySelectorAll("span[style]").forEach((s) => { if (window.getSelection().containsNode(s, true)) { while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s); s.remove(); } }); ctx.changed(); };
A.ul = (ctx, k) => styleSelection(ctx, `text-decoration-line:${k === "none" ? "none" : "underline"};text-decoration-style:${k === "none" ? "solid" : k}`);
A.doubleStrike = (ctx) => styleSelection(ctx, "text-decoration-line:line-through;text-decoration-style:double");
const FX = { shadow: "text-shadow:2px 2px 4px rgba(0,0,0,.4)", glow: "text-shadow:0 0 8px #60a5fa,0 0 16px #60a5fa", outline: "-webkit-text-stroke:1px currentColor;color:transparent", emboss: "text-shadow:1px 1px 0 #fff,-1px -1px 0 rgba(0,0,0,.35)", gradient: "background:linear-gradient(90deg,#4f5cff,#ec4899);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent" };
A.fx = (ctx, k) => { if (k === "none") { const ed = ctx.editor(); restoreSelection(ed); ed.querySelectorAll("span[style]").forEach((s) => { if (window.getSelection().containsNode(s, true)) ["text-shadow", "-webkit-text-stroke", "background", "-webkit-text-fill-color"].forEach((p) => s.style.removeProperty(p)); }); ctx.changed(); } else styleSelection(ctx, FX[k]); };
A.caps = (ctx, k) => styleSelection(ctx, k === "small" ? "font-variant:small-caps" : k === "all" ? "text-transform:uppercase" : "font-variant:normal;text-transform:none");
A.spacing = (ctx, v) => styleSelection(ctx, `letter-spacing:${v}px`);

// ===================== HOME: paragraph =====================
const BULLET = { disc: "disc", circle: "circle", square: "square", check: '"✔  "', arrow: '"➤  "', diamond: '"❖  "', star: '"★  "' };
A.bullet = (ctx, k) => {
  const ed = ctx.editor(); restoreSelection(ed);
  let list = closestIn(ed, "ul,ol");
  if (k === "none") { if (list) exec(list.tagName === "UL" ? "insertUnorderedList" : "insertOrderedList"); return ctx.changed(); }
  if (k === "custom") return ctx.form({ title: "Define new bullet", fields: [{ key: "c", label: "Bullet character", type: "text", default: "•" }] }).then((r) => { if (r?.c) A.bullet(ctx, "x:" + r.c); });
  if (!list || list.tagName !== "UL") { exec("insertUnorderedList"); list = closestIn(ed, "ul"); }
  if (list) list.style.listStyleType = k.startsWith("x:") ? JSON.stringify(k.slice(2) + "  ") : BULLET[k] || "disc";
  ctx.changed();
};
A.num = (ctx, k) => {
  const ed = ctx.editor(); restoreSelection(ed);
  let list = closestIn(ed, "ul,ol");
  if (k === "none") { if (list) exec(list.tagName === "UL" ? "insertUnorderedList" : "insertOrderedList"); return ctx.changed(); }
  if (k === "start") return ctx.form({ title: "Set numbering value", fields: [{ key: "v", label: "Start at", type: "number", default: 1 }] }).then((r) => { const l = closestIn(ed, "ol"); if (r && l) { l.setAttribute("start", r.v); ctx.changed(); } });
  if (!list || list.tagName !== "OL") { exec("insertOrderedList"); list = closestIn(ed, "ol"); }
  if (list) { list.classList.remove("nb-ml"); list.removeAttribute("data-ml"); list.style.listStyleType = { "decimal-paren": "nb-decimal-paren", "lower-alpha": "nb-lower-alpha-paren", "lower-alpha-dot": "lower-alpha" }[k] || k; }
  ctx.changed();
};
A.ml = (ctx, k) => {
  const ed = ctx.editor(); restoreSelection(ed);
  if (k === "level") { exec("indent"); return ctx.changed(); }
  let list = closestIn(ed, "ol"); if (!list) { exec("insertOrderedList"); list = closestIn(ed, "ol"); }
  while (list && list.parentElement?.closest("ol") && ed.contains(list.parentElement.closest("ol"))) list = list.parentElement.closest("ol");
  if (list) { list.classList.add("nb-ml"); list.setAttribute("data-ml", k); list.style.listStyleType = ""; }
  ctx.changed();
};
A.sort = (ctx, k) => {
  const ed = ctx.editor(); const bl = selectedBlocks(ed); if (bl.length < 2) return ctx.toast("Select two or more lines or list items.");
  const parent = bl[0].parentNode; const marker = document.createComment("s"); parent.insertBefore(marker, bl[0]);
  const key = (b) => b.textContent.trim(); const num = (b) => parseFloat(key(b).replace(/[^\d.\-]/g, "")) || 0;
  let out = [...bl];
  if (k === "az") out.sort((a, b) => key(a).localeCompare(key(b), undefined, { numeric: true, sensitivity: "base" }));
  if (k === "za") out.sort((a, b) => key(b).localeCompare(key(a), undefined, { numeric: true, sensitivity: "base" }));
  if (k === "num") out.sort((a, b) => num(a) - num(b)); if (k === "numdesc") out.sort((a, b) => num(b) - num(a));
  if (k === "shuffle") out.sort(() => Math.random() - 0.5);
  if (k === "unique") { const seen = new Set(); out = out.filter((b) => { const t = key(b).toLowerCase(); if (seen.has(t)) { b.remove(); return false; } seen.add(t); return true; }); }
  out.forEach((b) => marker.parentNode.insertBefore(b, marker)); marker.remove(); ctx.changed();
};
A.showMarks = (ctx) => { const ed = ctx.editor(); const on = ed.getAttribute("data-nb-marks") !== "1"; ed.setAttribute("data-nb-marks", on ? "1" : "0"); ctx.setToggle("showMarks", on); };
A.ls = (ctx, v) => {
  if (v === "custom") return ctx.form({ title: "Line spacing", fields: [{ key: "v", label: "Multiple (e.g. 1.5)", type: "number", default: 1.5, step: 0.05 }] }).then((r) => r && A.ls(ctx, String(r.v)));
  selectedBlocks(ctx.editor()).forEach((b) => { b.style.lineHeight = v; }); ctx.changed();
};
A.ps = (ctx, k) => { selectedBlocks(ctx.editor()).forEach((b) => { if (k === "before") b.style.marginTop = "12px"; else if (k === "after") b.style.marginBottom = "12px"; else { b.style.marginTop = "0"; b.style.marginBottom = "0"; } }); ctx.changed(); };
A.shade = (ctx, c) => { const ed = ctx.editor(); const cell = closestIn(ed, "td,th"); const t = cell ? [cell] : selectedBlocks(ed); t.forEach((b) => { if (c) b.style.setProperty("background-color", c, "important"); else b.style.removeProperty("background-color"); }); ctx.changed(); };
A.bd = async (ctx, k) => {
  const ed = ctx.editor(); const cell = closestIn(ed, "td,th"); const t = cell ? [cell] : selectedBlocks(ed);
  let color = getState().borderColor;
  if (k === "color") { const r = await ctx.form({ title: "Border color", fields: [{ key: "c", label: "Color", type: "color", default: color }] }); if (!r) return; setState({ borderColor: r.c }); return ctx.toast("Border colour set. Apply a border now."); }
  t.forEach((b) => {
    ["borderTop", "borderBottom", "borderLeft", "borderRight", "border", "borderRadius", "padding"].forEach((p) => { b.style[p] = ""; });
    const l = `1.5px solid ${color}`;
    if (k === "bottom") b.style.borderBottom = l; if (k === "top") b.style.borderTop = l; if (k === "left") b.style.borderLeft = l; if (k === "right") b.style.borderRight = l;
    if (["box", "all"].includes(k)) { b.style.border = l; b.style.padding = "4px 8px"; }
    if (k === "dashed") { b.style.border = `1.5px dashed ${color}`; b.style.padding = "4px 8px"; }
    if (k === "double") { b.style.border = `4px double ${color}`; b.style.padding = "4px 8px"; }
    if (k === "round") { b.style.border = l; b.style.borderRadius = "12px"; b.style.padding = "6px 12px"; }
  }); ctx.changed();
};
A.dir = (ctx, k) => { selectedBlocks(ctx.editor()).forEach((b) => { b.setAttribute("dir", k); b.style.textAlign = k === "rtl" ? "right" : "left"; }); ctx.changed(); };
const STYLES = {
  nospace: "margin:0;line-height:1.15", title: "font-size:2.6em;font-weight:300;letter-spacing:-.5px;line-height:1.15;margin:.2em 0 .4em", subtitle: "font-size:1.25em;color:#64748b;letter-spacing:.4px;margin:0 0 .6em",
  
  listpara: "margin-left:2em", code: "font-family:ui-monospace,Consolas,monospace;background:rgba(127,127,127,.15);padding:.6em .9em;border-radius:8px;font-size:.92em;white-space:pre-wrap", callout: "background:rgba(79,92,255,.1);border-left:4px solid #4f5cff;padding:.6em 1em;border-radius:6px",
};
A.style = (ctx, k) => {
  const ed = ctx.editor(); restoreSelection(ed);
  if (/^h[1-4]$/.test(k)) { exec("formatBlock", k); }
  else if (k === "p") exec("formatBlock", "p");
  else if (["quote", "intensequote"].includes(k)) {
    exec("formatBlock", "blockquote");
    // look comes from CSS (ribbon.css); Intense Quote is just a data flag, Quote clears it
    selectedBlocks(ed).forEach((b) => { const q = b.closest?.("blockquote"); if (!q) return; if (k === "intensequote") q.setAttribute("data-q", "intense"); else q.removeAttribute("data-q"); });
  }
  else if (k === "code") exec("formatBlock", "pre");
  else if (["subtle", "emphasis", "intense", "strong"].includes(k)) { styleSelection(ctx, { subtle: "font-style:italic;color:#6b7280", emphasis: "font-style:italic", intense: "font-style:italic;font-weight:700;color:var(--nb-h-color,#4f5cff)", strong: "font-weight:700" }[k]); return; }
  else if (k === "clear") { selectedBlocks(ed).forEach((b) => { b.removeAttribute("style"); b.removeAttribute("class"); b.removeAttribute("data-q"); }); exec("formatBlock", "p"); exec("removeFormat"); return ctx.changed(); }
  else exec("formatBlock", "p");
  if (STYLES[k]) selectedBlocks(ed).forEach((b) => { b.setAttribute("style", STYLES[k]); });
  ctx.changed();
};
A.find = (ctx) => ctx.find(false); A.replace = (ctx) => ctx.find(true);
A.sel = (ctx, k) => {
  const ed = ctx.editor(); const s = window.getSelection(); restoreSelection(ed);
  if (k === "all") { const r = document.createRange(); r.selectNodeContents(ed); s.removeAllRanges(); s.addRange(r); }
  if (k === "para") { const b = selectedBlocks(ed)[0]; if (b) { const r = document.createRange(); r.selectNodeContents(b); s.removeAllRanges(); s.addRange(r); } }
  if (k === "line") { s.collapseToStart?.(); s.modify("move", "backward", "lineboundary"); s.modify("extend", "forward", "lineboundary"); }
  if (k === "images") { const im = ed.querySelectorAll("img"); im.forEach((i) => { i.style.outline = "3px solid #4f5cff"; setTimeout(() => { i.style.outline = ""; }, 1800); }); ctx.toast(`${im.length} image(s) highlighted.`); }
  if (k === "similar") { const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); const sp = n?.closest("span[style]"); if (!sp) return ctx.toast("Put the cursor in formatted text first."); const st = sp.getAttribute("style"); const all = [...ed.querySelectorAll("span[style]")].filter((e) => e.getAttribute("style") === st); const ranges = all.map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r; }); try { CSS.highlights.set("nb-find", new Highlight(...ranges)); setTimeout(() => CSS.highlights.delete("nb-find"), 3000); } catch { /* old browser */ } ctx.toast(`${all.length} similar piece(s) highlighted.`); }
};
A.goto = async (ctx) => {
  const ed = ctx.editor(); const r = await ctx.form({ title: "Go To", fields: [{ key: "what", label: "Go to", type: "select", options: [["line", "Line / paragraph"], ["heading", "Heading"], ["image", "Image"], ["table", "Table"]], default: "line" }, { key: "n", label: "Number", type: "number", default: 1 }] }); if (!r) return;
  const list = { line: [...ed.children], heading: [...ed.querySelectorAll("h1,h2,h3,h4,h5,h6")], image: [...ed.querySelectorAll("img")], table: [...ed.querySelectorAll("table")] }[r.what]; const el = list[Math.max(0, +r.n - 1)];
  if (!el) return ctx.toast(`Only ${list.length} found.`); el.scrollIntoView({ behavior: "smooth", block: "center" }); const rg = document.createRange(); rg.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(rg);
};

// ===================== INSERT =====================
const pb = '<div class="nb-page-break" contenteditable="false"><span>Page break</span></div><p><br></p>';
A.pageBreak = (ctx) => insertHTML(ctx, pb);
A.blankPage = (ctx) => insertHTML(ctx, pb + pb.replace("<p><br></p>", ""));
A.cover = async (ctx, k) => {
  const ed = ctx.editor(); ed.querySelectorAll(".nb-cover").forEach((n) => n.remove());
  if (k === "remove") return ctx.changed();
  const r = await ctx.form({ title: "Cover page", fields: [{ key: "t", label: "Title", type: "text", default: ctx.hooks.getTitle?.() || "Document title" }, { key: "s", label: "Subtitle", type: "text", default: "" }, { key: "a", label: "Author / date", type: "text", default: `${new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}` }] }); if (!r) return;
  const st = { classic: "text-align:center;padding:25vh 0 0", modern: "padding:22vh 0 0;border-left:8px solid var(--nb-h-color,#4f5cff);padding-left:24px", minimal: "text-align:left;padding:30vh 0 0" }[k];
  const html = `<div class="nb-cover" contenteditable="true" style="${st}"><h1 style="font-size:3em;margin:0">${esc(r.t)}</h1><p style="font-size:1.3em;color:#64748b">${esc(r.s)}</p><p style="color:#94a3b8">${esc(r.a)}</p></div>${pb}`;
  ed.insertAdjacentHTML("afterbegin", html); ctx.changed(); ed.scrollIntoView?.();
};
const tableHtml = (rows, cols, head = true) => `<div class="nb-table-container"><table class="nb-table" contenteditable="true"><tbody>${Array.from({ length: rows }, (_, r) => `<tr>${Array.from({ length: cols }, () => (head && r === 0 ? "<th><br></th>" : "<td><br></td>")).join("")}</tr>`).join("")}</tbody></table></div><p><br></p>`;
A.tableGrid = (ctx, v) => { const [r, c] = String(v).split("x").map(Number); insertHTML(ctx, tableHtml(r, c)); };
A.tableDialog = async (ctx) => { const r = await ctx.form({ title: "Insert table", fields: [{ key: "r", label: "Rows", type: "number", default: 3 }, { key: "c", label: "Columns", type: "number", default: 3 }, { key: "h", label: "Header row", type: "checkbox", default: true }] }); if (r) insertHTML(ctx, tableHtml(Math.min(100, +r.r), Math.min(30, +r.c), r.h)); };
A.tableFromText = (ctx) => { const ed = ctx.editor(); const t = selectedText(ed); if (!t.trim()) return ctx.toast("Select tab/comma separated text first."); insertHTML(ctx, tsvToHtmlTable(t.includes("\t") ? t : t.replace(/,\s*/g, "\t"))); };
A.tableQuick = (ctx, k) => {
  const cell = (t) => t; let tsv = "";
  if (k === "calendar") { const d = new Date(); const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay(); const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const rows = [["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]]; let row = Array(first).fill(""); for (let i = 1; i <= days; i++) { row.push(String(i)); if (row.length === 7) { rows.push(row); row = []; } } if (row.length) rows.push([...row, ...Array(7 - row.length).fill("")]); tsv = rows.map((r) => r.map(cell).join("\t")).join("\n"); }
  if (k === "schedule") tsv = ["Time\tMon\tTue\tWed\tThu\tFri", ...["9:00", "11:00", "13:00", "15:00", "17:00"].map((t) => `${t}\t\t\t\t\t`)].join("\n");
  if (k === "compare") tsv = "Feature\tOption A\tOption B\nPrice\t\t\nSpeed\t\t\nQuality\t\t";
  insertHTML(ctx, tsvToHtmlTable(tsv));
};
A.picture = (ctx) => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.multiple = true; i.onchange = () => i.files?.length && ctx.hooks.onInsertImage?.(i.files); i.click(); };
A.onlinePicture = (ctx) => ctx.hooks.onOpenImageUrl?.();
A.shape = (ctx, arg) => {
  const st = getState();
  const id = typeof arg === "object" ? arg.id : arg;
  const fill = (typeof arg === "object" && arg.fill) || st.accent;
  const stroke = (typeof arg === "object" && arg.stroke) || "#1e293b";
  if (ctx.hooks?.startShapeDraw) {
    ctx.hooks.startShapeDraw({ id, fill, stroke });
    return;
  }
  insertHTML(ctx, svgImg(shapeSvg(id, fill, stroke), 120, 120, id));
};
A.emoji = (ctx, ch) => insertText(ctx, ch); A.symbolIns = A.emoji;
A.solid = (ctx, id) => insertHTML(ctx, svgImg(solidSvgX(id, getState().accent), 140, 140, id));
A.smart = async (ctx, k) => {
  const hint = { hierarchy: "One item per line (first line = top box)", org: "First line = top box. Next lines = departments. Start a line with - to put it under the department above.", radial: "First line = centre, other lines around it", matrix: "Four lines = four boxes (use | to split text)", venn: "2 to 4 lines, one per circle" }[k] || "One item per line";
  const sample = { org: "CEO\nSales\n- Asia\n- Europe\nTech\n- App\n- Web", radial: "Stiknex\nNotes\nBoard\nTools\nFonts", matrix: "Fast\nSlow\nCheap\nRisky", venn: "Design\nCode\nSupport" }[k] || "Plan\nBuild\nTest\nLaunch";
  const r = await ctx.form({ title: `SmartArt: ${k}`, fields: [{ key: "t", label: hint, type: "textarea", default: sample }, { key: "pal", label: "Colours", type: "select", options: Object.keys(PALETTES).map((p) => [p, p[0].toUpperCase() + p.slice(1)]), default: "vivid" }] }); if (!r) return;
  const items = r.t.split("\n").map((s) => s.trimEnd()).filter((s) => s.trim()).map((s) => s.trim()).slice(0, 20); if (!items.length) return;
  const [svg, w, h] = smartArtSvgX(k, items, { palette: r.pal === "vivid" ? undefined : r.pal }); insertHTML(ctx, svgImg(svg, w, h, "SmartArt")); };
A.chart = async (ctx, k) => {
  const r = await ctx.form({ title: "Chart", okLabel: "Insert chart", fields: [{ key: "title", label: "Title", type: "text", default: "Sales" }, { key: "d", label: "Data: one row per line → Label, value[, value2…]. First line may be series names (start with #). Scatter: Name, x, y. Bubble: Name, x, y, size. Gauge: Name, value, max. Heat map: Name, v1, v2…", type: "textarea", default: k === "scatter" ? "A, 2, 5\nB, 4, 9\nC, 7, 3\nD, 9, 8" : k === "heatmap" ? "# Q1, Q2, Q3\nNorth, 12, 30, 22\nSouth, 8, 14, 40" : k === "gauge" ? "Score, 72, 100" : k === "stacked" || k === "hstacked" ? "# Web, App\nJan, 12, 8\nFeb, 19, 11\nMar, 7, 14" : "Jan, 12\nFeb, 19\nMar, 7\nApr, 15" }, { key: "pal", label: "Colours", type: "select", options: Object.keys(PALETTES).map((p) => [p, p[0].toUpperCase() + p.slice(1)]), default: "vivid" }, { key: "vals", label: "Show values on the chart", type: "checkbox", default: true }] }); if (!r) return;
  let series = []; const rows = [];
  r.d.split("\n").map((l) => l.trim()).filter(Boolean).forEach((l) => { const p = l.split(/[,\t]/).map((s) => s.trim()); if (l.startsWith("#")) { series = p.slice(1); return; } const vals = p.slice(1).map((v) => parseFloat(v)).filter((v) => Number.isFinite(v)); if (p[0] && vals.length) rows.push({ label: p[0], values: vals }); });
  if (!rows.length) return ctx.toast("Add at least one row like: Jan, 12");
  const [svg, w, h] = chartSvgX(k, r.title, rows, series, { palette: r.pal === "vivid" ? undefined : r.pal, values: r.vals === false ? false : undefined }); insertHTML(ctx, svgImg(svg, w, h, r.title || "Chart"));
};
A.screenshot = async (ctx) => {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); const v = document.createElement("video"); v.srcObject = stream; await v.play(); await new Promise((r) => setTimeout(r, 350));
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d").drawImage(v, 0, 0); stream.getTracks().forEach((t) => t.stop());
    c.toBlob((b) => b && ctx.hooks.onInsertImage?.([new File([b], `screenshot-${Date.now()}.png`, { type: "image/png" })]), "image/png");
  } catch { ctx.toast("Screen capture was cancelled or blocked."); }
};
A.ai = (ctx, task) => ctx.openDialog("ai", { task });
A.wikipedia = (ctx) => ctx.openDialog("wikipedia");
A.smartLookup = (ctx) => ctx.openDialog("wikipedia", { query: selectedText(ctx.editor()).trim() });
A.onlineVideo = async (ctx) => {
  const r = await ctx.form({ title: "Online video", fields: [{ key: "u", label: "Video link (YouTube or any URL)", type: "text" }] }); if (!r?.u) return;
  let u; try { u = new URL(r.u.trim()); } catch { return ctx.toast("That is not a valid link."); }
  if (!/^https?:$/.test(u.protocol)) return ctx.toast("Only http(s) links are allowed.");
  const id = u.hostname.includes("youtu.be") ? u.pathname.slice(1) : u.searchParams.get("v");
  insertHTML(ctx, `<p><a class="nb-video" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer" contenteditable="false">${id && /^[\w-]{6,15}$/.test(id) ? `<img src="https://img.youtube.com/vi/${id}/hqdefault.jpg" alt="Video" width="320" style="max-width:100%;border-radius:10px;display:block">` : ""}<span>▶ ${esc(u.hostname)}</span></a></p>`);
};
A.audioNote = (ctx) => ctx.openDialog("recorder");
A.link = async (ctx) => {
  const ed = ctx.editor(); const t = selectedText(ed);
  const r = await ctx.form({ title: "Link", fields: [{ key: "t", label: "Text to display", type: "text", default: t }, { key: "u", label: "Address", type: "text", default: "https://" }] }); if (!r?.u) return;
  let u; try { u = new URL(/^[a-z]+:/i.test(r.u) ? r.u : `https://${r.u}`); } catch { return ctx.toast("Invalid address."); }
  if (!/^(https?|mailto|tel):$/.test(u.protocol)) return ctx.toast("Only http, https, mailto and tel links are allowed.");
  insertHTML(ctx, `<a href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(r.t || u.href)}</a>`);
};
A.bookmark = async (ctx) => { const r = await ctx.form({ title: "Bookmark", fields: [{ key: "n", label: "Name (letters, numbers, dashes)", type: "text" }] }); if (!r?.n) return; const id = "bm-" + r.n.trim().replace(/[^\w\-]+/g, "-"); insertHTML(ctx, `<a id="${id}" class="nb-bookmark" data-bookmark="${esc(r.n)}" contenteditable="false">🔖</a>`); };
A.crossRef = (ctx) => ctx.openDialog("crossref"); A.crossRef2 = A.crossRef;
const hf = (ctx, kind, inner) => { const ed = ctx.editor(); ed.querySelectorAll(`[data-nb-hf="${kind}"]`).forEach((n) => n.remove()); if (!inner) return ctx.changed(); const el = `<div class="${kind === "header" ? "nb-hdr" : "nb-ftr"}" data-nb-hf="${kind}" style="display:flex;justify-content:space-between;gap:12px;border-${kind === "header" ? "bottom" : "top"}:1px dashed rgba(127,127,127,.5);padding:4px 0;font-size:.8em;color:#64748b">${inner}</div>`; ed.insertAdjacentHTML(kind === "header" ? "afterbegin" : "beforeend", el); ctx.changed(); };
A.header = (ctx, k) => { const t = esc(ctx.hooks.getTitle?.() || "Title"); const d = new Date().toLocaleDateString(); hf(ctx, "header", { blank: "<span>Header text</span>", title: `<span>${t}</span><span>${d}</span>`, three: "<span>Left</span><span>Center</span><span>Right</span>", remove: "" }[k]); };
A.footer = (ctx, k) => hf(ctx, "footer", { blank: "<span>Footer text</span>", page: '<span style="flex:1;text-align:center">Page <span class="nb-pgnum"></span></span>', three: "<span>Left</span><span>Center</span><span>Right</span>", remove: "" }[k]);
A.pn = (ctx, k) => { if (k === "here") return insertHTML(ctx, '<span class="nb-pgnum"></span>'); if (k === "remove") { ctx.editor().querySelectorAll(".nb-pgnum").forEach((n) => n.remove()); return ctx.changed(); } hf(ctx, k === "top" ? "header" : "footer", '<span style="flex:1;text-align:center">Page <span class="nb-pgnum"></span></span>'); };
const TB = { simple: "border:1.5px solid #94a3b8;padding:10px 14px;border-radius:6px", quote: "border-top:3px solid #4f5cff;border-bottom:3px solid #4f5cff;padding:12px 18px;font-size:1.3em;font-style:italic;text-align:center;margin:1em 2em", sidebar: "float:right;width:34%;margin:0 0 8px 16px;background:rgba(79,92,255,.08);padding:10px 14px;border-radius:6px", note: "background:#fef08a;color:#422006;padding:12px 16px;box-shadow:2px 3px 8px rgba(0,0,0,.2);transform:rotate(-1deg);width:60%", warn: "background:#fef2f2;border-left:5px solid #ef4444;padding:10px 14px;border-radius:4px;color:#7f1d1d", info: "background:#eff6ff;border-left:5px solid #3b82f6;padding:10px 14px;border-radius:4px;color:#1e3a8a" };
A.tb = (ctx, k) => insertHTML(ctx, `<div class="nb-textbox" style="${TB[k]}">${hasSelection(ctx.editor()) ? esc(selectedText(ctx.editor())) : "Type here"}</div><p><br></p>`);
const LOREM = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.";
A.qp = async (ctx, k) => {
  const st = getState();
  if (k === "date") return insertText(ctx, new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }));
  if (k === "time") return insertText(ctx, new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
  if (k === "lorem") return insertHTML(ctx, `<p>${LOREM}</p><p>${LOREM}</p>`);
  if (k === "snippet") { const ed = ctx.editor(); const box = document.createElement("div"); const r = restoreSelection(ed); if (!r || r.collapsed) return ctx.toast("Select the text to save first."); box.appendChild(r.cloneContents()); const f = await ctx.form({ title: "Save snippet", fields: [{ key: "n", label: "Snippet name", type: "text" }] }); if (f?.n) { setState({ snippets: [...st.snippets, { name: f.n, html: box.innerHTML }].slice(-50) }); ctx.toast("Snippet saved."); } return; }
  if (k === "insertSnippet") { if (!st.snippets.length) return ctx.toast("No snippets saved yet."); const f = await ctx.form({ title: "Insert snippet", fields: [{ key: "i", label: "Snippet", type: "select", options: st.snippets.map((s, i) => [String(i), s.name]) }] }); if (f) insertHTML(ctx, st.snippets[+f.i].html); }
};
const WA = { gradient: "background:linear-gradient(90deg,#4f5cff,#ec4899);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;font-weight:800", outline: "-webkit-text-stroke:2px #4f5cff;-webkit-text-fill-color:transparent;font-weight:800", shadow: "text-shadow:3px 3px 0 #cbd5e1;font-weight:800", neon: "color:#fff;text-shadow:0 0 6px #4f5cff,0 0 14px #4f5cff,0 0 28px #4f5cff;background:#0f172a;padding:2px 12px;border-radius:6px;font-weight:800", retro: "color:#f59e0b;text-shadow:3px 3px 0 #b91c1c;font-weight:900;letter-spacing:2px" };
A.wa = (ctx, k) => insertHTML(ctx, `<p style="font-size:2.4em;line-height:1.2"><span style="${WA[k]}">${esc(selectedText(ctx.editor()) || "WordArt")}</span></p>`);
A.dc = (ctx, k) => { const b = selectedBlocks(ctx.editor())[0]; if (!b) return; b.querySelectorAll(".nb-dropcap").forEach((s) => { s.replaceWith(s.textContent); }); if (k === "none") return ctx.changed(); const t = b.textContent; if (!t) return; b.textContent = ""; const s = document.createElement("span"); s.className = "nb-dropcap"; s.style.cssText = `float:left;font-size:3.4em;line-height:.85;padding:4px 8px 0 0;font-weight:700;${k === "margin" ? "margin-left:-1.1em" : ""}`; s.textContent = t[0]; b.append(s, t.slice(1)); ctx.changed(); };
A.signatureLine = (ctx) => insertHTML(ctx, '<p style="margin-top:2.5em">✕ <span style="display:inline-block;width:260px;border-bottom:1.5px solid #334155">&nbsp;</span></p><p style="font-size:.85em;color:#64748b;margin:0">Signature / Name / Date</p>');
A.dateTime = async (ctx) => { const d = new Date(); const opts = [["a", d.toLocaleDateString()], ["b", d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })], ["c", d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })], ["d", d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })], ["e", d.toLocaleString()], ["f", d.toISOString().slice(0, 10)]]; const r = await ctx.form({ title: "Date & time", fields: [{ key: "f", label: "Format", type: "select", options: opts }] }); if (r) insertText(ctx, opts.find((o) => o[0] === r.f)[1]); };
A.importFile = (ctx) => { const i = document.createElement("input"); i.type = "file"; i.accept = ".txt,.md,.html,.htm,.csv,text/*"; i.onchange = async () => { const f = i.files?.[0]; if (!f) return; const t = await f.text(); if (/\.html?$/i.test(f.name)) insertHTML(ctx, await processRichHtml(t)); else if (/\.csv$/i.test(f.name)) insertHTML(ctx, tsvToHtmlTable(t.replace(/,/g, "\t"))); else insertHTML(ctx, plainTextToHtml(t)); }; i.click(); };
A.eq = async (ctx, k) => {
  const T = { frac: "\\frac{a}{b}", sqrt: "\\sqrt{x^2+y^2}", power: "x^{n}", sum: "\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}", integral: "\\int_a^b f(x)\\,dx", quad: "x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}", pyth: "a^2+b^2=c^2", matrix: "\\begin{bmatrix}1&0\\\\0&1\\end{bmatrix}" };
  const r = await ctx.form({ title: "Equation (LaTeX)", fields: [{ key: "t", label: "Formula — e.g. \\frac{a}{b}, x^2, \\sqrt{x}, \\sum, \\int, \\alpha", type: "textarea", default: T[k] || "E=mc^2" }] }); if (!r?.t) return;
  try { const katex = (await import("katex")).default; await import("katex/dist/katex.min.css"); insertHTML(ctx, `<span class="nb-eq" data-tex="${esc(r.t)}" contenteditable="false">${katex.renderToString(r.t, { output: "html", throwOnError: true, displayMode: false, trust: false })}</span>&nbsp;`); } catch (e) { ctx.toast(`Equation error: ${String(e.message || e).slice(0, 90)}`); }
};
A.hr = (ctx) => insertHTML(ctx, "<hr><p><br></p>");

// ===================== DESIGN / LAYOUT / VIEW =====================
const L_ = (ctx, patch) => { setState({ layout: patch }); ctx.refresh(); };
const D_ = (ctx, patch) => { setState({ design: patch }); ctx.refresh(); };
A.theme = (ctx, k) => { if (k === "reset") { D_(ctx, { theme: "" }); L_(ctx, { pageColor: "" }); return; } D_(ctx, { theme: k }); L_(ctx, { pageColor: "" }); }; A.set = (ctx, k) => D_(ctx, { set: k }); A.col = (ctx, k) => { D_(ctx, { colors: k }); }; A.font = (ctx, k) => D_(ctx, { fonts: k === "default" ? "" : k });
A.psp = (ctx, k) => D_(ctx, { spacing: k }); A.img = (ctx, k) => D_(ctx, { imgFx: k });
A.setDefault = (ctx) => { const s = getState(); setState({ savedDefault: { design: s.design, layout: { pageColor: s.layout.pageColor, pageBorder: s.layout.pageBorder, size: s.layout.size, margins: s.layout.margins } } }); ctx.toast("Design saved. It is remembered for all your notes on this device."); };
A.wm = async (ctx, k) => { if (k === "custom") { const r = await ctx.form({ title: "Watermark", fields: [{ key: "t", label: "Text", type: "text", default: "DRAFT" }] }); if (r) L_(ctx, { watermark: r.t }); return; } L_(ctx, { watermark: k === "none" ? "" : k }); };
A.pagecolor = (ctx, c) => L_(ctx, { pageColor: c || "" });
A.pb = async (ctx, k) => { if (k === "color") { const r = await ctx.form({ title: "Border colour", fields: [{ key: "c", label: "Colour", type: "color", default: getState().layout.pageBorderColor }] }); if (r) L_(ctx, { pageBorderColor: r.c }); return; } L_(ctx, { pageBorder: k }); };
A.mar = async (ctx, k) => { if (k === "custom") { const r = await ctx.form({ title: "Custom margins (px)", fields: [{ key: "x", label: "Left / right", type: "number", default: 96 }, { key: "y", label: "Top / bottom", type: "number", default: 96 }] }); if (r) L_(ctx, { margins: `c:${r.x},${r.y}`, size: getState().layout.size === "full" ? "a4" : getState().layout.size }); return; } L_(ctx, { margins: k, size: getState().layout.size === "full" ? "a4" : getState().layout.size }); };
A.ori = (ctx, k) => L_(ctx, { orientation: k, size: getState().layout.size === "full" ? "a4" : getState().layout.size });
A.size = ((prev) => (ctx, k) => { if (/^\d/.test(String(k))) return prev(ctx, k); L_(ctx, { size: k }); })(A.size);
A.cols = async (ctx, k) => { if (k === "custom") { const r = await ctx.form({ title: "Columns", fields: [{ key: "n", label: "Number of columns (1–6)", type: "number", default: 2 }] }); if (r) L_(ctx, { columns: Math.max(1, Math.min(6, +r.n)) }); return; } L_(ctx, { columns: k === "left" || k === "right" ? 2 : +k }); };
A.br = (ctx, k) => insertHTML(ctx, { page: pb, column: '<div class="nb-col-break" contenteditable="false" style="break-after:column"></div>', wrap: '<div style="clear:both"></div>', sectionNext: pb + '<hr class="nb-section">', sectionCont: '<hr class="nb-section">' }[k] || "");
A.ln = (ctx, k) => L_(ctx, { lineNumbers: k === "on" }); A.hy = (ctx, k) => L_(ctx, { hyphen: k === "auto" });
const blockPx = (prop) => (ctx, v) => { selectedBlocks(ctx.editor()).forEach((b) => { b.style[prop] = px(v); }); ctx.changed(); };
A.indentLeft = blockPx("marginLeft"); A.indentRight = blockPx("marginRight"); A.spaceBefore = blockPx("marginTop"); A.spaceAfter = blockPx("marginBottom");
const selImg = (ctx) => { const ed = ctx.editor(); return ctx.hooks.getSelectedImage?.() || ed.querySelector("img.nb-selected") || (window.getSelection().anchorNode && (window.getSelection().anchorNode.nodeType === 1 ? window.getSelection().anchorNode : window.getSelection().anchorNode.parentElement)?.closest?.("img")); };
const objTarget = (ctx) => selImg(ctx) || closestIn(ctx.editor(), ".nb-textbox,table,.nb-table-container");
A.pos = (ctx, k) => { const o = objTarget(ctx); if (!o) return ctx.toast("Click a picture or box first."); o.style.float = k === "left" || k === "right" ? k : ""; o.style.display = k === "center" ? "block" : ""; o.style.margin = k === "center" ? "8px auto" : k === "left" ? "4px 14px 4px 0" : k === "right" ? "4px 0 4px 14px" : ""; ctx.changed(); };
A.wrap = (ctx, k) => { const o = objTarget(ctx); if (!o) return ctx.toast("Click a picture or box first."); o.style.float = ["square", "tight"].includes(k) ? (o.style.float || "left") : ""; o.style.position = ["behind", "front"].includes(k) ? "relative" : ""; o.style.zIndex = k === "behind" ? "-1" : k === "front" ? "5" : ""; o.style.display = k === "topbottom" ? "block" : ""; if (k === "tight") o.style.shapeOutside = "margin-box"; ctx.changed(); };
A.bringForward = (ctx) => { const o = objTarget(ctx); if (o) { o.style.position = "relative"; o.style.zIndex = String((+o.style.zIndex || 0) + 1); ctx.changed(); } else ctx.toast("Click a picture first."); };
A.sendBackward = (ctx) => { const o = objTarget(ctx); if (o) { o.style.position = "relative"; o.style.zIndex = String((+o.style.zIndex || 0) - 1); ctx.changed(); } else ctx.toast("Click a picture first."); };
A.selectionPane = (ctx) => ctx.openDialog("selection");
A.alo = (ctx, k) => { const o = objTarget(ctx); if (o) { o.style.display = "block"; o.style.margin = k === "center" ? "8px auto" : k === "right" ? "8px 0 8px auto" : "8px auto 8px 0"; ctx.changed(); } else selectedBlocks(ctx.editor()).forEach((b) => { b.style.textAlign = k; }); ctx.changed(); };
A.groupObjs = (ctx) => { const ed = ctx.editor(); const imgs = [...ed.querySelectorAll("img")].filter((i) => window.getSelection().containsNode(i, true)); if (imgs.length < 2) return ctx.toast("Select two or more pictures."); const g = document.createElement("div"); g.className = "nb-group"; g.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start"; imgs[0].parentNode.insertBefore(g, imgs[0]); imgs.forEach((i) => g.appendChild(i)); ctx.changed(); };
A.rot = (ctx, k) => { const o = selImg(ctx); if (!o) return ctx.toast("Click a picture first."); const cur = +(o.dataset.rot || 0); let fh = o.dataset.fh === "1", fv = o.dataset.fv === "1"; let rot = cur; if (k === "cw") rot += 90; if (k === "ccw") rot -= 90; if (k === "fh") fh = !fh; if (k === "fv") fv = !fv; if (k === "reset") { rot = 0; fh = false; fv = false; } o.dataset.rot = rot; o.dataset.fh = fh ? "1" : "0"; o.dataset.fv = fv ? "1" : "0"; o.style.transform = `rotate(${rot}deg) scaleX(${fh ? -1 : 1}) scaleY(${fv ? -1 : 1})`; ctx.changed(); };

const view = (ctx, v) => { const L = getState().layout; L_(ctx, { view: L.view === v ? "print" : v }); };
A.viewPrint = (ctx) => L_(ctx, { view: "print" }); A.viewWeb = (ctx) => view(ctx, "web"); A.viewOutline = (ctx) => view(ctx, "outline"); A.viewDraft = (ctx) => view(ctx, "draft");
A.viewRead = (ctx) => ctx.hooks.toggleRead?.();
A.lt = (ctx, k) => { const ed = ctx.editor(); const col = ed.parentElement.parentElement; if (k === "off") { ["data-nb-focus", "data-nb-spacing", "data-nb-narrow", "data-nb-dys"].forEach((a) => col.removeAttribute(a)); return; } col.setAttribute({ focus: "data-nb-focus", spacing: "data-nb-spacing", narrow: "data-nb-narrow", dyslexic: "data-nb-dys" }[k], "1"); };
A.pmVertical = (ctx) => L_(ctx, { sideScroll: false }); A.pmSide = (ctx) => L_(ctx, { sideScroll: true });
A.ruler = (ctx) => L_(ctx, { ruler: !getState().layout.ruler }); A.gridlines = (ctx) => L_(ctx, { grid: !getState().layout.grid });
A.navPane = (ctx) => ctx.openDialog("nav");
A.zoom = (ctx, v) => L_(ctx, { zoom: Math.max(30, Math.min(300, +v)) }); A.zoom100 = (ctx) => A.zoom(ctx, 100);
A.zoomOne = (ctx) => { const a = ctx.area(); const d = pageDims(getState().layout) || [794, 1123]; A.zoom(ctx, Math.floor(Math.min((a.clientHeight - 40) / d[1], (a.clientWidth - 40) / d[0]) * 100)); };
A.zoomMulti = (ctx) => A.zoom(ctx, 55);
A.zoomWidth = (ctx) => { const a = ctx.area(); const d = pageDims(getState().layout) || [a.clientWidth, 0]; A.zoom(ctx, Math.floor(((a.clientWidth - 24) / d[0]) * 100)); };
A.newWindow = () => window.open(window.location.href, "_blank");
A.arrangeAll = (ctx) => ctx.openDialog("mirror"); A.splitView = (ctx) => ctx.openDialog("mirror");
A.help = (ctx) => ctx.openDialog("help", { tab: "guide" }); A.about = (ctx) => ctx.openDialog("help", { tab: "about" });
A.training = () => { import("../../../utils/tour").then((m) => m.startTour("notepad")); };
A.contact = () => { window.dispatchEvent(new CustomEvent("stiknex:feedback", { detail: { kind: "urgent" } })); };
A.feedback = () => { window.dispatchEvent(new CustomEvent("stiknex:feedback", { detail: { kind: "feedback" } })); };
A.mac = (ctx, k) => {
  const st = getState();
  if (k === "rec") { ctx.macro.start(); ctx.toast("Recording… do your actions, then Stop recording."); }
  if (k === "stop") { const m = ctx.macro.stop(); if (m.length) { setState({ macros: [...st.macros, { name: `Macro ${st.macros.length + 1}`, steps: m }].slice(-20) }); ctx.toast(`Macro saved (${m.length} steps).`); } else ctx.toast("Nothing was recorded."); }
  if (k === "run") { const m = st.macros[st.macros.length - 1]; if (!m) return ctx.toast("No macro yet."); m.steps.forEach((s) => ctx.run(s.id, s.arg, true)); }
  if (k === "list") ctx.openDialog("macros");
  if (k === "clear") { setState({ macros: [] }); ctx.toast("Macros deleted."); }
};

export const ACTIONS = { ...A, ...DOC_ACTIONS };
export function runAction(id, ctx, argOverride) {
  const i = String(id).indexOf(":"); const key = i < 0 ? id : id.slice(0, i); const arg = argOverride ?? (i < 0 ? undefined : id.slice(i + 1));
  const fn = ACTIONS[key] || ACTIONS[id];
  if (!fn) { ctx.toast(`"${id}" is not available yet.`); return; }
  try { const out = fn(ctx, arg, id); if (out && out.catch) out.catch((e) => ctx.toast(String(e.message || e).slice(0, 120))); } catch (e) { console.warn("ribbon action failed", id, e); ctx.toast("That action failed."); }
}
export { applyLayout, applyDesign, rememberSelection };
