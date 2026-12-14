import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TABS, PALETTE } from "./ribbonDefs";
import SmartDropdown from "./SmartDropdown";
import { Dialogs, FormDialog } from "./RibbonDialogs";
import { runAction, applyLayout, applyDesign } from "./ribbonActions";
import { getState, setState, rememberSelection, COLORSETS } from "./ribbonCore";
import { renderPreview, setTracking, activeRows } from "./ribbonDocTools";
import { SHAPES, shapeSvg, EMOJI, SYMBOLS } from "./ribbonGraphics";
import { solidSvgX } from "./ribbonGraphics2";
import { PAPER_STYLES } from "../paperStyles";
import "./ribbon.css";

const PAGE_BG_STYLES = [
  { id: "dotted", label: "Dotted Grid", icon: "fa-solid fa-braille" },
  { id: "ruled", label: "Ruled Lines", icon: "fa-solid fa-bars" },
  { id: "grid", label: "Square Grid", icon: "fa-solid fa-border-all" },
  { id: "graph", label: "Graph Paper", icon: "fa-solid fa-table-cells" },
  { id: "blank", label: "Plain / Blank", icon: "fa-regular fa-square" },
  { id: "sepia", label: "Vintage Sepia", icon: "fa-solid fa-scroll" },
  { id: "dark", label: "Dark Paper", icon: "fa-solid fa-moon" },
  ...PAPER_STYLES,
];

const OPEN_KEY = "stiknex_nb_ribbon_tab";

function Picker({ def, ctx, close, run }) {
  const st = getState();
  if (def.picker === "tableGrid") return <TableGrid onPick={(r, c) => { run("tableGrid", `${r}x${c}`); close(); }} />;
  if (def.picker === "colors") return <ColorPicker action={def.action} run={run} close={close} />;
  if (def.picker === "pageBg") return <PageBgPicker ctx={ctx} run={run} close={close} />;
  if (def.picker === "fontsApi") return <FontsApi run={run} close={close} />;
  if (def.picker === "shapes") return <ShapePicker run={run} close={close} />;
  if (def.picker === "emoji" || def.picker === "symbols") return <Chars data={def.picker === "emoji" ? EMOJI : SYMBOLS} onPick={(c) => run("emoji", c)} />;
  if (def.picker === "fields") return <div>{st.merge.fields.length ? st.merge.fields.map((f) => <button key={f} className="nb-menu-item" onClick={() => { run(`mf:${f}`); close(); }}>«{f}»</button>) : <div className="nb-menu-note">Load recipients first (Select Recipients).</div>}</div>;
  if (def.picker === "zoom") return <Zoom value={st.layout.zoom} onPick={(z) => run("zoom", z)} close={close} />;
  if (def.picker === "notebooks") { const l = ctx.hooks.listNotebooks?.() || []; return <div>{l.length ? l.map((n) => <button key={n.id} className="nb-menu-item" onClick={() => { ctx.hooks.switchNotebook?.(n.id); close(); }}>{n.name}</button>) : <div className="nb-menu-note">No other notebooks.</div>}</div>; }
  return null;
}
const hsl = (h, sat, l) => { sat /= 100; l /= 100; const a = sat * Math.min(l, 1 - l); const f = (n) => { const k = (n + h / 30) % 12; const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * c).toString(16).padStart(2, "0"); }; return `#${f(0)}${f(8)}${f(4)}`; };
const HUES = [0, 15, 30, 45, 60, 90, 140, 170, 190, 210, 230, 260, 285, 310, 335];
const SHADES = [92, 82, 70, 58, 46, 36, 26, 16];
const GRID = SHADES.map((l) => HUES.map((h) => hsl(h, 80, l)));
const GRAYS = Array.from({ length: 15 }, (_, i) => { const v = Math.round((i / 14) * 255).toString(16).padStart(2, "0"); return `#${v}${v}${v}`; });
const RECENT_KEY = "stiknex_nb_recent_colors";
function ShapePicker({ run, close }) {
  const st = getState();
  const [fill, setFill] = useState(st.accent || "#4f5cff");
  const [noFill, setNoFill] = useState(false);
  const [stroke, setStroke] = useState("#1e293b");
  const activeFill = noFill ? "transparent" : fill;
  return (
    <div style={{ minWidth: 235 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 6px 6px", borderBottom: "1px solid rgba(127,127,127,.2)", fontSize: 11.5 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 4 }}>Fill <input type="color" value={fill} disabled={noFill} onChange={(e) => setFill(e.target.value)} style={{ width: 24, height: 22, padding: 0, border: 0 }} /></label>
        <label style={{ display: "flex", alignItems: "center", gap: 3, cursor: "pointer" }}><input type="checkbox" checked={noFill} onChange={(e) => setNoFill(e.target.checked)} /> No fill</label>
        <label style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: "auto" }}>Border <input type="color" value={stroke} onChange={(e) => setStroke(e.target.value)} style={{ width: 24, height: 22, padding: 0, border: 0 }} /></label>
      </div>
      <div className="nb-shapes">{SHAPES.map(([id, l]) => <button key={id} title={l} onClick={() => { run("shape", { id, fill: activeFill, stroke }); close(); }} dangerouslySetInnerHTML={{ __html: shapeSvg(id, activeFill, stroke).replace(/width="\d+" height="\d+"/, 'width="34" height="34"') }} />)}</div>
    </div>
  );
}
function ColorPicker({ action, run, close }) {
  const [hex, setHex] = useState("#");
  const [recent, setRecent] = useState(() => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch { return []; } });
  const apply = (c) => { run(action, c); if (!c) return close(); const n = [c, ...recent.filter((x) => x !== c)].slice(0, 15); setRecent(n); try { localStorage.setItem(RECENT_KEY, JSON.stringify(n)); } catch { /* ignore */ } close(); };
  const ok = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex);
  const Sw = ({ c }) => <button key={c} className="nb-sw" style={{ background: c }} title={c} onClick={() => apply(c)} />;
  return (
    <div className="nb-colors" style={{ minWidth: 300 }}>
      <button className="nb-menu-item" onClick={() => apply("")}>No color</button>
      <div className="nb-menu-head">Standard</div>
      <div className="nb-swatches">{PALETTE.map((c) => <Sw key={c} c={c} />)}</div>
      <div className="nb-menu-head">Shades</div>
      <div className="nb-swatches nb-fine">{GRAYS.map((c) => <Sw key={c} c={c} />)}{GRID.flat().map((c, i) => <Sw key={i} c={c} />)}</div>
      {recent.length > 0 && <><div className="nb-menu-head">Recent</div><div className="nb-swatches">{recent.map((c) => <Sw key={c} c={c} />)}</div></>}
      <div className="nb-menu-head">Custom colour</div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", padding: "2px 8px 8px" }}>
        <input type="color" aria-label="Pick a colour" value={ok && hex.length === 7 ? hex : "#4f46e5"} onChange={(e) => setHex(e.target.value)} style={{ width: 34, height: 28, padding: 0 }} />
        <input value={hex} onChange={(e) => setHex(("#" + e.target.value.replace(/[^0-9a-f]/gi, "")).slice(0, 7))} placeholder="#RRGGBB" aria-label="Hex colour" style={{ width: 90, padding: "3px 6px" }} onKeyDown={(e) => e.key === "Enter" && ok && apply(hex)} />
        <button className="nb-menu-item" style={{ width: "auto" }} disabled={!ok} onClick={() => apply(hex)}>Apply</button>
        {"EyeDropper" in window && <button className="nb-menu-item" style={{ width: "auto" }} title="Pick from screen" onClick={async () => { try { const r = await new window.EyeDropper().open(); apply(r.sRGBHex); } catch { /* cancelled */ } }}><i className="fa-solid fa-eye-dropper" /></button>}
      </div>
    </div>
  );
}
function PageBgPicker({ ctx, run, close }) {
  const [tab, setTab] = useState(() => (getState().layout.pageColor ? "solid" : "paper"));
  const curPaper = ctx.hooks.paperType || "dotted";
  return (
    <div style={{ minWidth: 300 }}>
      <div className="nb-tabs" style={{ marginBottom: 6 }}>
        <button type="button" className={tab === "paper" ? "on" : ""} onClick={() => setTab("paper")}>Paper Style</button>
        <button type="button" className={tab === "solid" ? "on" : ""} onClick={() => setTab("solid")}>Solid Color</button>
      </div>
      {tab === "paper" ? (
        <div style={{ maxHeight: 290, overflow: "auto" }}>
          {PAGE_BG_STYLES.map((opt) => (
            <button key={opt.id} type="button" className={`nb-menu-item ${curPaper === opt.id && !getState().layout.pageColor && !getState().design.theme ? "on" : ""}`} onClick={() => { if (getState().design.theme) run("theme", "reset"); else run("pagecolor", ""); ctx.hooks.setPaperType?.(opt.id); close(); }}>
              <i className={opt.icon} /><span>{opt.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <ColorPicker action="pagecolor" run={run} close={close} />
      )}
    </div>
  );
}
function FontsApi({ run, close }) {
  const [q, setQ] = useState(""); const [items, setItems] = useState([]); const [err, setErr] = useState("");
  useEffect(() => {
    const ac = new AbortController();
    const t = setTimeout(() => {
      fetch(`/font-api/families?q=${encodeURIComponent(q)}&limit=40`, { signal: ac.signal }).then((r) => r.json()).then((j) => { setItems(j.items || []); setErr(""); }).catch((e) => e.name !== "AbortError" && setErr("Font library not reachable right now."));
    }, 180);
    return () => { clearTimeout(t); ac.abort(); };
  }, [q]);
  return (
    <div style={{ minWidth: 260, maxHeight: 340, overflow: "auto" }}>
      <div className="nb-menu-head">Search all fonts</div>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search fonts…" aria-label="Search fonts" style={{ width: "calc(100% - 16px)", margin: "0 8px 6px", padding: "4px 8px" }} />
      {err && <div className="nb-menu-note">{err}</div>}
      {items.map((f) => <button key={f.slug} className="nb-menu-item" onClick={() => { run("font", `api:${f.slug}|${f.name}`); close(); }}><span>{f.name}</span><small style={{ opacity: .6, marginLeft: "auto" }}>{f.category}</small></button>)}
    </div>
  );
}
function TableGrid({ onPick }) { const [h, setH] = useState([0, 0]); return <div className="nb-tg"><div className="nb-tg-label">{h[0] ? `${h[0]} × ${h[1]} table` : "Insert table"}</div><div className="nb-tg-grid">{Array.from({ length: 8 }, (_, r) => Array.from({ length: 10 }, (_, c) => <button key={`${r}-${c}`} className={r < h[0] && c < h[1] ? "on" : ""} onMouseEnter={() => setH([r + 1, c + 1])} onClick={() => onPick(r + 1, c + 1)} />))}</div></div>; }
function Chars({ data, onPick }) { const keys = Object.keys(data); const [k, setK] = useState(keys[0]); return <div className="nb-chars"><div className="nb-chars-tabs">{keys.map((x) => <button key={x} className={x === k ? "on" : ""} onClick={() => setK(x)}>{x}</button>)}</div><div className="nb-chars-grid">{data[k].map((c, i) => <button key={i} onClick={() => onPick(c)}>{c}</button>)}</div></div>; }
function Zoom({ value, onPick, close }) { return <div style={{ minWidth: 190 }}>{[50, 75, 90, 100, 125, 150, 200].map((z) => <button key={z} className={`nb-menu-item ${z === value ? "on" : ""}`} onClick={() => { onPick(z); close(); }}>{z}%</button>)}<div className="nb-menu-item" style={{ display: "block" }}><input type="range" min="30" max="300" value={value} onChange={(e) => onPick(+e.target.value)} style={{ width: "100%" }} /><small>{value}%</small></div></div>; }

function Item({ item, ctx, dark, on, openId, setOpenId, run, keyTip, showKt, dimKt, curFontSize }) {
  const ref = useRef(null); const isOpen = openId === item.id;
  const hasMenu = item.kind === "menu" || item.kind === "split";
  const click = () => { if (hasMenu) setOpenId(isOpen ? null : item.id); else if (item.kind !== "number") run(item.id); };
  const [num, setNum] = useState("");
  const iconColor = item.id === "themeColors" ? COLORSETS[getState().design.colors] : undefined;
  if (item.kind === "number") return <label className="nb-num" title={item.tip} data-nb-itemid={item.id}><i className={item.icon} /><span>{item.label2 || item.label}</span><input type="number" min={item.min} max={item.max} step={item.step} value={num} placeholder="0" onChange={(e) => setNum(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && num !== "") { run(item.id, num); setNum(""); } }} onBlur={() => { if (num !== "") { run(item.id, num); setNum(""); } }} />{showKt && keyTip && <span className={`nb-kt ${dimKt ? "nb-kt-dim" : ""}`}>{keyTip}</span>}</label>;
  return (
    <>
      <button ref={ref} type="button" data-nb-itemid={item.id} className={`nb-rb ${item.big ? "nb-rb-big" : ""} ${item.showLabel ? "nb-lbl" : ""} ${on ? "nb-on" : ""} ${isOpen ? "nb-open" : ""}`} title={item.tip} aria-label={item.label} aria-haspopup={hasMenu || undefined} aria-expanded={hasMenu ? isOpen : undefined} onMouseDown={(e) => e.preventDefault()} onClick={click}>
        {item.id === "fontSize" ? <span style={{ fontSize: 11, fontWeight: 700, minWidth: 18, textAlign: "center" }}>{curFontSize}</span> : <i className={item.icon} style={iconColor ? { color: iconColor } : undefined} />}<span className="nb-rb-l">{item.label2 || item.label}{hasMenu && <i className="fa-solid fa-caret-down nb-car" />}</span>
        {showKt && keyTip && <span className={`nb-kt ${dimKt ? "nb-kt-dim" : ""}`}>{keyTip}</span>}
      </button>
      {hasMenu && (
        <SmartDropdown anchorRef={ref} open={isOpen} onClose={() => setOpenId(null)} dark={dark} className={item.wide ? "nb-dd-wide" : ""}>
          {item.menu.map((e, i) => e.picker ? <Picker key={i} def={e} ctx={ctx} close={() => setOpenId(null)} run={run} />
            : e.sep ? <div key={i} className="nb-menu-sep" /> : e.header ? <div key={i} className="nb-menu-head">{e.header}</div>
              : <button key={i} className="nb-menu-item" title={e.desc} onClick={() => { run(e.id, e.arg); setOpenId(null); }}>{e.id?.startsWith("solid:") && <span style={{ width: 22, height: 22, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }} dangerouslySetInnerHTML={{ __html: solidSvgX(e.id.slice(6), getState().accent).replace(/width="\d+" height="\d+"/, 'width="22" height="22"') }} />}{e.icon && <i className={e.icon} />}{e.label}</button>)}
        </SmartDropdown>
      )}
    </>
  );
}

const TAB_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
function assignKeyTips(items) {
  const used = new Set();
  const map = new Map();
  for (const it of items) {
    const words = String(it.label2 || it.label || it.id).toUpperCase().replace(/[^A-Z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
    const letters = words.join("");
    const cands = [];
    if (words.length >= 2) cands.push(words[0][0] + words[1][0]);
    if (letters.length >= 2) cands.push(letters[0] + letters[1]);
    for (let i = 1; i < letters.length; i++) cands.push(letters[0] + letters[i]);
    const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (const a of alpha) for (const b of alpha) cands.push((letters[0] || a) + b);
    const code = cands.find((c) => c.length === 2 && !used.has(c)) || "ZZ";
    used.add(code);
    map.set(it.id, code);
  }
  return map;
}

export default function RibbonPanel({ darkMode, editorRef, paperAreaRef, hooks, homeExtra, altKeyActive = false, onDismissAltKeytips }) {
  const [tab, setTab] = useState(() => {
    try {
      const v = localStorage.getItem(OPEN_KEY);
      if (v !== null) return v;
      return typeof window !== "undefined" && window.innerWidth < 640 ? "" : "home";
    } catch { return "home"; }
  });
  const [openId, setOpenId] = useState(null);
  const [ribbonKeyMode, setRibbonKeyMode] = useState(false);
  const [altPrefix, setAltPrefix] = useState("");
  const [toggles, setToggles] = useState({});
  const [dialog, setDialog] = useState(null);
  const [formReq, setFormReq] = useState(null);
  const [toast, setToast] = useState("");
  const [tick, setTick] = useState(0);
  const [curFontSize, setCurFontSize] = useState(16);
  const [winW, setWinW] = useState(() => (typeof window !== "undefined" ? window.innerWidth : 1280));
  const [rec, setRec] = useState(false);
  const recSteps = useRef([]); const recOn = useRef(false); const toastT = useRef(0); const stateBag = useRef({});
  const hooksRef = useRef(hooks); hooksRef.current = hooks;

  const ctx = useMemo(() => {
    const c = {
      editor: () => editorRef.current, area: () => paperAreaRef.current, state: stateBag.current,
      get hooks() { return hooksRef.current; },
      changed: () => hooksRef.current.onContentChange?.(true),
      toast: (m) => { setToast(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(""), 3200); },
      form: (spec) => new Promise((resolve) => setFormReq({ spec, resolve })),
      openDialog: (name, props) => setDialog({ name, props }),
      find: (replace) => window.dispatchEvent(new CustomEvent("nb:find", { detail: { replace } })),
      refresh: () => setTick((n) => n + 1),
      setToggle: (id, v) => setToggles((t) => ({ ...t, [id]: v })),
      macro: { start: () => { recSteps.current = []; recOn.current = true; setRec(true); }, stop: () => { recOn.current = false; setRec(false); return recSteps.current; } },
      run: (id, arg, silent) => { if (recOn.current && !silent && !/^mac/.test(id)) recSteps.current.push({ id, arg }); runAction(id, c, arg); },
    };
    return c;
    // eslint-disable-next-line
  }, []);
  const run = useCallback((id, arg) => ctx.run(id, arg), [ctx]);

  // keep selection remembered + apply persisted layout/design
  useEffect(() => {
    const f = () => {
      rememberSelection(editorRef.current);
      const s = window.getSelection();
      const ed = editorRef.current;
      if (s && s.anchorNode && ed?.contains(s.anchorNode)) {
        const el = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement;
        if (el) setCurFontSize(Math.round(parseFloat(getComputedStyle(el).fontSize) || 16));
      }
    };
    document.addEventListener("selectionchange", f);
    return () => document.removeEventListener("selectionchange", f);
  }, [editorRef]);
  useEffect(() => {
    const ed = editorRef.current; if (!ed) return;
    const s = getState(); applyLayout(ed, s.layout); applyDesign(ed, s.design, s.layout);
    if (!s.merge.preview) renderPreview(ed);
    const col = ed.parentElement?.parentElement; if (col) col.setAttribute("data-nb-mhl", s.merge.highlight ? "1" : "0");
  }, [tick, editorRef, darkMode]);
  useEffect(() => { let raf = 0; const r = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { setWinW(window.innerWidth); setTick((n) => n + 1); }); }; window.addEventListener("resize", r); return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", r); }; }, []);
  // internal links (TOC, cross-reference, footnotes, bookmarks)
  useEffect(() => {
    const ed = editorRef.current; if (!ed) return undefined;
    const click = (e) => { const a = e.target.closest?.("a[href^='#']"); if (!a || !ed.contains(a)) return; const id = a.getAttribute("href").slice(1); if (!id) return; const t = ed.querySelector(`#${CSS.escape(id)}`); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: "smooth", block: "center" }); } };
    ed.addEventListener("click", click); return () => { ed.removeEventListener("click", click); setTracking(ctx, false); };
  }, [editorRef, ctx]);
  // Ctrl+H = replace, Ctrl+Shift+Alt shortcuts could go here
  useEffect(() => { const k = (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "h" && editorRef.current?.contains(document.activeElement)) { e.preventDefault(); ctx.find(true); } }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [ctx, editorRef]);

  const isMobile = winW < 640;
  const visibleTabs = useMemo(() => TABS.filter((t) => !isMobile || !t.desktopOnly), [isMobile]);
  const L = getState().layout, M = getState().merge;
  const isOn = (id) => ({ ruler: L.ruler, gridlines: L.grid, viewPrint: L.view === "print", viewWeb: L.view === "web", viewOutline: L.view === "outline", viewDraft: L.view === "draft", pmVertical: !L.sideScroll, pmSide: L.sideScroll, highlightFields: M.highlight, previewMerge: M.preview, viewRead: hooks.readMode, splitView: dialog?.name === "mirror", navPane: dialog?.name === "nav" }[id] ?? !!toggles[id]);
  const cur = visibleTabs.find((t) => t.id === tab) || (tab ? visibleTabs.find((t) => t.id === "home") : null);
  const curItems = useMemo(() => (cur ? cur.groups.filter((g) => !isMobile || !g.desktopOnly).flatMap((g) => g.items.filter((it) => !isMobile || !it.desktopOnly)) : []), [cur, isMobile]);
  const keyTips = useMemo(() => assignKeyTips(curItems), [curItems]);
  const pick = (id) => { setOpenId(null); const n = tab === id ? "" : id; setTab(n); try { localStorage.setItem(OPEN_KEY, n); } catch { /* ignore */ } };

  useEffect(() => {
    window.dispatchEvent(new Event("nb:ribbon-mounted"));
  }, []);

  useEffect(() => {
    if (!altKeyActive) { setRibbonKeyMode(false); setAltPrefix(""); }
  }, [altKeyActive]);

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!altKeyActive && !e.altKey) return;
      if (e.key === "Escape") { setRibbonKeyMode(false); setAltPrefix(""); return; }
      const dIdx = TAB_KEYS.indexOf(e.key);
      if (dIdx !== -1 && visibleTabs[dIdx]) {
        e.preventDefault(); e.stopPropagation();
        const t = visibleTabs[dIdx];
        setOpenId(null); setTab(t.id);
        try { localStorage.setItem(OPEN_KEY, t.id); } catch { /* ignore */ }
        setRibbonKeyMode(true); setAltPrefix("");
        return;
      }
      if (!ribbonKeyMode || !altKeyActive) return;
      if (e.key === "Backspace") { e.preventDefault(); e.stopPropagation(); setAltPrefix(""); return; }
      const ch = e.key.toUpperCase();
      if (!/^[A-Z0-9]$/.test(ch)) return;
      e.preventDefault(); e.stopPropagation();
      if (!altPrefix) {
        const hasMatch = [...keyTips.values()].some((code) => code.startsWith(ch));
        if (hasMatch) setAltPrefix(ch);
        return;
      }
      const full = altPrefix + ch;
      const matchId = [...keyTips.entries()].find(([, code]) => code === full)?.[0];
      setAltPrefix("");
      if (matchId) {
        const item = curItems.find((x) => x.id === matchId);
        setRibbonKeyMode(false);
        onDismissAltKeytips?.();
        if (item?.kind === "menu" || item?.kind === "split") setOpenId(item.id);
        else if (item?.kind === "number") document.querySelector(`[data-nb-itemid="${item.id}"] input`)?.focus();
        else if (item) run(item.id);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [altKeyActive, ribbonKeyMode, altPrefix, visibleTabs, keyTips, curItems, run, onDismissAltKeytips]);

  return (
    <div className={`nb-ribbon ${darkMode ? "nb-ribbon-dark" : ""}`} data-nb-ribbon data-nb-tab={cur?.id || ""}>
      <div className="nb-rtabs" role="tablist" onKeyDown={(e) => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; const i = visibleTabs.findIndex((t) => t.id === (tab || visibleTabs[0].id)); const n = visibleTabs[(i + (e.key === "ArrowRight" ? 1 : visibleTabs.length - 1)) % visibleTabs.length]; e.preventDefault(); pick(n.id === tab ? "" : n.id); setTab(n.id); try { localStorage.setItem(OPEN_KEY, n.id); } catch { /* ignore */ } requestAnimationFrame(() => document.querySelector(".nb-rtab.on")?.focus()); }}>
        <div id="nb-ribbon-left" className="nb-rtab-left" />
        {visibleTabs.map((t, ti) => <button key={t.id} role="tab" tabIndex={cur?.id === t.id || (!tab && t === visibleTabs[0]) ? 0 : -1} aria-selected={cur?.id === t.id} className={`nb-rtab ${cur?.id === t.id ? "on" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(t.id)}>{t.label}{altKeyActive && TAB_KEYS[ti] && <span className="nb-kt nb-kt-tab">{TAB_KEYS[ti]}</span>}</button>)}
        {rec && <span className="nb-rec" title="Recording a macro. View → Macros → Stop recording">● REC</span>}
        <span className="nb-rtab-spacer" />
        {cur && isMobile && <button className="nb-rtab nb-rtab-close" title="Collapse ribbon" aria-label="Collapse ribbon" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(cur.id)}><i className="fa-solid fa-chevron-up" /></button>}
        <button className="nb-rtab nb-rtab-q" title="Help||Open the complete guide to every tool." onMouseDown={(e) => e.preventDefault()} onClick={() => ctx.openDialog("help", { tab: "guide" })}><i className="fa-solid fa-circle-question" /> Help</button>
        <div id="nb-ribbon-right" className="nb-rtab-right" />
      </div>
      {cur && (
        <div className="nb-rbody" role="tabpanel">
          {cur.groups.filter((g) => !isMobile || !g.desktopOnly).map((g, gi) => {
            const items = g.items.filter((it) => !isMobile || !it.desktopOnly);
            if (!items.length) return null;
            return (
              <Fragment key={g.label}>
                {cur.id === "home" && homeExtra && gi === 1 && <div className="nb-rgroup nb-rgroup-fmt"><div className="nb-ritems nb-fmt-wrap">{homeExtra}</div><div className="nb-rgl">Format</div></div>}
                <div className="nb-rgroup"><div className={`nb-ritems ${items.filter((x) => !x.big).length >= 2 ? "nb-two" : ""} ${g.compact ? "nb-compact" : ""}`}>{items.map((it) => { const kt = keyTips.get(it.id); return <Item key={it.id} item={it} ctx={ctx} dark={darkMode} on={isOn(it.id)} openId={openId} setOpenId={setOpenId} run={run} keyTip={kt} showKt={altKeyActive && ribbonKeyMode} dimKt={!!altPrefix && kt && !kt.startsWith(altPrefix)} curFontSize={curFontSize} />; })}</div><div className="nb-rgl">{g.label}</div></div>
              </Fragment>
            );
          })}
          {cur.id === "home" && homeExtra && <div className="nb-rgroup nb-rgroup-draw"><div id="nb-ribbon-home-draw" className="nb-ritems" /><div className="nb-rgl">Draw</div></div>}
        </div>
      )}
      {formReq && <FormDialog spec={formReq.spec} dark={darkMode} onDone={(v) => { formReq.resolve(v); setFormReq(null); }} />}
      <Dialogs dialog={dialog} ctx={ctx} dark={darkMode} onClose={() => setDialog(null)} />
      {toast && createPortal(<div className="nb-toast" role="status">{toast}</div>, document.body)}
    </div>
  );
}
export { activeRows };
