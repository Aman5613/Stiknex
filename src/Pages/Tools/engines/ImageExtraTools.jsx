import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { removeBackground, autoKey } from "./bgRemoveCore";
import { buildLogoSvg, logoSpec, LOGO_COUNT, PALETTES, MARKS } from "./svgLogoEngine";

/* Shared tiny helpers ---------------------------------------------------------------- */
const card = "p-8 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-3xl text-center bg-slate-50 dark:bg-slate-900/40 relative";
const btn = "px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 transition disabled:opacity-50";
const btn2 = "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 transition";
const label = "block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1";
const checker = { backgroundImage: "linear-gradient(45deg,#d1d5db 25%,transparent 25%),linear-gradient(-45deg,#d1d5db 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d1d5db 75%),linear-gradient(-45deg,transparent 75%,#d1d5db 75%)", backgroundSize: "16px 16px", backgroundPosition: "0 0,0 8px,8px -8px,-8px 0", backgroundColor: "#fff" };

function download(href, name) { const a = document.createElement("a"); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
function downloadText(text, name, type = "image/svg+xml") { const u = URL.createObjectURL(new Blob([text], { type })); download(u, name); setTimeout(() => URL.revokeObjectURL(u), 2000); }
const baseName = (n) => String(n || "image").replace(/\.[^/.]+$/, "");
const fmtKB = (b) => (b > 1048576 ? (b / 1048576).toFixed(2) + " MB" : (b / 1024).toFixed(1) + " KB");

function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read this image")); i.src = src; });
}
const readFile = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });

function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async (t) => {
    try { await navigator.clipboard.writeText(t); } catch { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  }, []);
  return [copied, copy];
}

function Drop({ onFiles, multiple, title, hint, accept = "image/*" }) {
  const [over, setOver] = useState(false);
  return (
    <div className={`${card} ${over ? "border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/30" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = [...e.dataTransfer.files].filter((x) => x.type.startsWith("image/") || /\.(svg|avif|heic)$/i.test(x.name)); if (f.length) onFiles(multiple ? f : [f[0]]); }}>
      <input type="file" accept={accept} multiple={multiple} onChange={(e) => { const f = [...(e.target.files || [])]; if (f.length) onFiles(f); e.target.value = ""; }} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" aria-label={title} />
      <h4 className="font-bold text-slate-900 dark:text-white">{title}</h4>
      <p className="text-xs text-slate-500 mt-1">{hint}</p>
    </div>
  );
}

/* ============================================================================
   1. IMAGE BACKGROUND REMOVER (colour-key, in browser)
   ============================================================================ */
export function BackgroundRemoverTool() {
  const [src, setSrc] = useState(null);
  const [name, setName] = useState("image");
  const [mode, setMode] = useState("edge");
  const [tol, setTol] = useState(28);
  const [feather, setFeather] = useState(1);
  const [key, setKey] = useState(null); // null = auto
  const [bg, setBg] = useState("transparent");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [picking, setPicking] = useState(false);
  const [err, setErr] = useState("");
  const srcCanvas = useRef(null);
  const outCanvas = useRef(null);
  const [ver, setVer] = useState(0);

  const onFiles = async ([file]) => {
    try {
      setErr(""); const url = await readFile(file); const img = await loadImage(url);
      const max = 2200, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
      c.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
      srcCanvas.current = c; setName(baseName(file.name)); setKey(null); setSrc(url); setVer((v) => v + 1);
    } catch (e) { setErr(e.message); }
  };

  useEffect(() => {
    const c = srcCanvas.current, out = outCanvas.current;
    if (!c || !out || !src) return;
    const t = setTimeout(() => {
      const ctx = c.getContext("2d", { willReadFrequently: true });
      const id = ctx.getImageData(0, 0, c.width, c.height);
      const px = removeBackground(id, { mode, key: key || undefined, tolerance: tol, feather });
      out.width = c.width; out.height = c.height;
      const o = out.getContext("2d");
      o.clearRect(0, 0, out.width, out.height);
      if (bg === "color") { o.fillStyle = bgColor; o.fillRect(0, 0, out.width, out.height); }
      const tmp = document.createElement("canvas"); tmp.width = c.width; tmp.height = c.height;
      tmp.getContext("2d").putImageData(new ImageData(px, c.width, c.height), 0, 0);
      o.drawImage(tmp, 0, 0);
    }, 60);
    return () => clearTimeout(t);
  }, [src, ver, mode, tol, feather, key, bg, bgColor]);

  const pick = (e) => {
    if (!picking || !srcCanvas.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * srcCanvas.current.width);
    const y = Math.floor(((e.clientY - r.top) / r.height) * srcCanvas.current.height);
    const d = srcCanvas.current.getContext("2d", { willReadFrequently: true }).getImageData(x, y, 1, 1).data;
    setKey([d[0], d[1], d[2]]); setPicking(false);
  };
  const autoC = useMemo(() => { const c = srcCanvas.current; return c && src ? autoKey(c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height)) : null; }, [src, ver]);
  const shown = key || autoC;

  return (
    <div className="space-y-6">
      <Drop onFiles={onFiles} title="Choose an Image to Remove its Background" hint="PNG, JPG, WebP. Processed on your device, nothing is uploaded." />
      {err && <p className="text-sm text-red-500 font-semibold">{err}</p>}
      {src && (
        <div className="grid lg:grid-cols-[320px_1fr] gap-6">
          <div className="space-y-4">
            <div>
              <span className={label}>Mode</span>
              <div className="flex gap-2">
                <button className={mode === "edge" ? btn : btn2} onClick={() => setMode("edge")} title="Removes only the background connected to the image border">Edge (safe)</button>
                <button className={mode === "global" ? btn : btn2} onClick={() => setMode("global")} title="Removes this colour everywhere, including holes inside the subject">Everywhere</button>
              </div>
            </div>
            <div>
              <span className={label}>Background colour {key ? "(picked)" : "(auto from corners)"}</span>
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-lg border border-slate-300" style={{ background: shown ? `rgb(${shown.join(",")})` : "#fff" }} />
                <button className={picking ? btn : btn2} onClick={() => setPicking((p) => !p)}>{picking ? "Click on the image…" : "Pick from image"}</button>
                {key && <button className={btn2} onClick={() => setKey(null)}>Auto</button>}
              </div>
            </div>
            <div><span className={label}>Tolerance: {tol}</span><input type="range" min="1" max="80" value={tol} onChange={(e) => setTol(+e.target.value)} className="w-full" /></div>
            <div><span className={label}>Edge softness: {feather}px</span><input type="range" min="0" max="6" value={feather} onChange={(e) => setFeather(+e.target.value)} className="w-full" /></div>
            <div>
              <span className={label}>Result background</span>
              <div className="flex items-center gap-2">
                <button className={bg === "transparent" ? btn : btn2} onClick={() => setBg("transparent")}>Transparent</button>
                <button className={bg === "color" ? btn : btn2} onClick={() => setBg("color")}>Colour</button>
                {bg === "color" && <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} aria-label="Background colour" />}
              </div>
            </div>
            <button className={btn + " w-full"} onClick={() => download(outCanvas.current.toDataURL("image/png"), `${name}-no-bg.png`)}>Download PNG</button>
            <p className="text-[11px] text-slate-500 leading-relaxed">Colour-based remover: best for plain or studio backgrounds, logos, signatures and screenshots. Photos with busy or similar-coloured backgrounds need a higher tolerance or the “Pick” tool.</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><span className={label}>Original {picking && "· click to pick"}</span>
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700" style={{ cursor: picking ? "crosshair" : "default" }}>
                <img src={src} alt="Original" className="w-full h-auto block" onClick={pick} draggable={false} /></div></div>
            <div><span className={label}>Result</span>
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700" style={checker}><canvas ref={outCanvas} className="w-full h-auto block" /></div></div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   2. IMAGE -> SVG CODE (vector trace or embed)
   ============================================================================ */
const TRACE_PRESETS = {
  logo: { colorsampling: 2, numberofcolors: 8, ltres: 1, qtres: 1, pathomit: 12, blurradius: 0, strokewidth: 0, roundcoords: 1 },
  detailed: { colorsampling: 2, numberofcolors: 24, ltres: 0.5, qtres: 0.5, pathomit: 4, blurradius: 1, blurdelta: 20, strokewidth: 0, roundcoords: 1 },
  posterized: { colorsampling: 2, numberofcolors: 6, ltres: 2, qtres: 2, pathomit: 20, blurradius: 2, blurdelta: 30, strokewidth: 0, roundcoords: 1 },
  bw: { colorsampling: 0, numberofcolors: 2, pal: [{ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }], ltres: 1, qtres: 1, pathomit: 10, blurradius: 1, strokewidth: 0, roundcoords: 1 },
};

export function ImageToSvgTool() {
  const [file, setFile] = useState(null);
  const [dataUrl, setDataUrl] = useState(null);
  const [preset, setPreset] = useState("logo");
  const [colors, setColors] = useState(8);
  const [maxSide, setMaxSide] = useState(600);
  const [method, setMethod] = useState("trace");
  const [svg, setSvg] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, copy] = useCopy();
  const dims = useRef({ w: 0, h: 0 });

  const onFiles = async ([f]) => { setErr(""); setSvg(""); setFile(f); setDataUrl(await readFile(f)); };

  useEffect(() => {
    if (!dataUrl) return;
    let dead = false;
    setBusy(true); setErr("");
    const t = setTimeout(async () => {
      try {
        const img = await loadImage(dataUrl);
        const nw = img.naturalWidth || 300, nh = img.naturalHeight || 150;
        dims.current = { w: nw, h: nh };
        if (method === "embed") {
          const out = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${nw}" height="${nh}" viewBox="0 0 ${nw} ${nh}">\n  <image width="${nw}" height="${nh}" xlink:href="${dataUrl}"/>\n</svg>`;
          if (!dead) setSvg(out); return;
        }
        const s = Math.min(1, maxSide / Math.max(nw, nh));
        const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(nw * s)); c.height = Math.max(1, Math.round(nh * s));
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const mod = await import("imagetracerjs");
        const Tracer = mod.default || mod;
        const opts = { ...TRACE_PRESETS[preset], numberofcolors: preset === "bw" ? 2 : colors, viewbox: true, desc: false };
        const out = Tracer.imagedataToSVG(ctx.getImageData(0, 0, c.width, c.height), opts);
        if (!dead) setSvg(out);
      } catch (e) { if (!dead) setErr(e?.message || "Could not convert this image"); }
      finally { if (!dead) setBusy(false); }
    }, 80);
    return () => { dead = true; clearTimeout(t); };
  }, [dataUrl, preset, colors, maxSide, method]);

  const bytes = svg ? new Blob([svg]).size : 0;
  return (
    <div className="space-y-6">
      <Drop onFiles={onFiles} title="Choose an Image to Convert to SVG" hint="PNG, JPG, WebP, GIF, BMP. Get real vector paths or an embedded SVG, with copy-ready code." />
      {err && <p className="text-sm text-red-500 font-semibold">{err}</p>}
      {dataUrl && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><span className={label}>Method</span>
              <div className="flex gap-2"><button className={method === "trace" ? btn : btn2} onClick={() => setMethod("trace")}>Vector trace</button><button className={method === "embed" ? btn : btn2} onClick={() => setMethod("embed")}>Embed image</button></div></div>
            {method === "trace" && (<>
              <div><span className={label}>Preset</span>
                <select value={preset} onChange={(e) => setPreset(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm">
                  <option value="logo">Logo / flat art</option><option value="detailed">Detailed illustration</option><option value="posterized">Posterized</option><option value="bw">Black &amp; white</option></select></div>
              <div><span className={label}>Colours: {preset === "bw" ? 2 : colors}</span><input type="range" min="2" max="48" disabled={preset === "bw"} value={colors} onChange={(e) => setColors(+e.target.value)} className="w-full" /></div>
              <div><span className={label}>Trace size: {maxSide}px</span><input type="range" min="200" max="1200" step="50" value={maxSide} onChange={(e) => setMaxSide(+e.target.value)} className="w-full" /></div>
            </>)}
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div><span className={label}>Original</span><div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-2" style={checker}><img src={dataUrl} alt="Original" className="max-h-80 mx-auto" /></div></div>
            <div><span className={label}>SVG result {busy && "· working…"}</span><div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-2 min-h-[8rem]" style={checker}>{svg && <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt="SVG preview" className="max-h-80 mx-auto" />}</div></div>
          </div>
          {svg && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 font-semibold mr-auto">{fmtKB(bytes)} · {(svg.match(/<path/g) || []).length} paths</span>
                <button className={btn} onClick={() => copy(svg)}>{copied ? "Copied!" : "Copy SVG code"}</button>
                <button className={btn2} onClick={() => downloadText(svg, `${baseName(file?.name)}.svg`)}>Download .svg</button>
              </div>
              <textarea readOnly value={svg} className="w-full h-56 font-mono text-[11px] p-3 rounded-2xl bg-slate-900 text-emerald-300 border border-slate-700" onFocus={(e) => e.target.select()} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. IMAGE -> PNG (any format, batch, scale, flatten)
   ============================================================================ */
export function ImageToPngTool() {
  const [items, setItems] = useState([]);
  const [scale, setScale] = useState(100);
  const [flatten, setFlatten] = useState(false);
  const [bgColor, setBgColor] = useState("#ffffff");
  const [err, setErr] = useState("");
  const raw = useRef([]);

  const render = useCallback(async () => {
    const out = [];
    for (const r of raw.current) {
      try {
        const img = await loadImage(r.url);
        let w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { w = 512; h = 512; } // SVGs with no intrinsic size
        const s = scale / 100, W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
        const c = document.createElement("canvas"); c.width = W; c.height = H;
        const ctx = c.getContext("2d");
        if (flatten) { ctx.fillStyle = bgColor; ctx.fillRect(0, 0, W, H); }
        ctx.drawImage(img, 0, 0, W, H);
        const blob = await new Promise((res) => c.toBlob(res, "image/png"));
        out.push({ name: baseName(r.name) + ".png", url: URL.createObjectURL(blob), size: blob.size, W, H, from: r.size });
      } catch { out.push({ name: r.name, error: true }); }
    }
    setItems((old) => { old.forEach((o) => o.url && URL.revokeObjectURL(o.url)); return out; });
  }, [scale, flatten, bgColor]);

  const onFiles = async (files) => { setErr(""); raw.current = await Promise.all(files.map(async (f) => ({ name: f.name, size: f.size, url: await readFile(f) }))); render(); };
  useEffect(() => { if (raw.current.length) render(); }, [render]);

  const downloadAll = () => items.filter((i) => !i.error).forEach((i, n) => setTimeout(() => download(i.url, i.name), n * 250));
  return (
    <div className="space-y-6">
      <Drop multiple onFiles={onFiles} title="Choose Images to Convert to PNG" hint="JPG, WebP, GIF, BMP, AVIF, SVG and more. Select many files at once." />
      {err && <p className="text-sm text-red-500">{err}</p>}
      {items.length > 0 && (
        <>
          <div className="flex flex-wrap items-end gap-6">
            <div className="w-56"><span className={label}>Scale: {scale}%</span><input type="range" min="25" max="400" step="25" value={scale} onChange={(e) => setScale(+e.target.value)} className="w-full" /></div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300"><input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} /> Fill transparent areas</label>
            {flatten && <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} aria-label="Fill colour" />}
            {items.length > 1 && <button className={btn + " ml-auto"} onClick={downloadAll}>Download all ({items.length})</button>}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((it, i) => it.error ? (
              <div key={i} className="p-4 rounded-2xl border border-red-300 text-sm text-red-500">Could not read {it.name}</div>
            ) : (
              <div key={i} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                <div className="rounded-xl overflow-hidden h-40 flex items-center justify-center" style={checker}><img src={it.url} alt={it.name} className="max-h-40 max-w-full" /></div>
                <div className="text-xs font-bold truncate" title={it.name}>{it.name}</div>
                <div className="text-[11px] text-slate-500">{it.W}×{it.H}px · {fmtKB(it.from)} → {fmtKB(it.size)}</div>
                <button className={btn + " w-full"} onClick={() => download(it.url, it.name)}>Download PNG</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ============================================================================
   4. SVG LOGO GENERATOR (500 logos, SVG preview + code)
   ============================================================================ */
const PAGE = 48;
export function SvgLogoGeneratorTool() {
  const [name, setName] = useState("Stiknex");
  const [tagline, setTagline] = useState("Notes made simple");
  const [bg, setBg] = useState("transparent");
  const [page, setPage] = useState(0);
  const [markFilter, setMarkFilter] = useState(-1);
  const [palFilter, setPalFilter] = useState(-1);
  const [sel, setSel] = useState(null);
  const [custom, setCustom] = useState(null); // custom colours for selected logo
  const [markOnly, setMarkOnly] = useState(false);
  const [copied, copy] = useCopy();
  const [dName, setDName] = useState(name), [dTag, setDTag] = useState(tagline);
  useEffect(() => { const t = setTimeout(() => { setDName(name); setDTag(tagline); }, 200); return () => clearTimeout(t); }, [name, tagline]);

  const list = useMemo(() => {
    const all = Array.from({ length: LOGO_COUNT }, (_, i) => logoSpec(i));
    return all.filter((s) => (markFilter < 0 || s.template === markFilter) && (palFilter < 0 || s.palette === palFilter));
  }, [markFilter, palFilter]);
  useEffect(() => { setPage(0); }, [markFilter, palFilter]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const view = list.slice(page * PAGE, page * PAGE + PAGE);
  const opts = { name: dName || "Brand", tagline: dTag, bg };

  const selSpec = sel != null ? logoSpec(sel) : null;
  const selSvg = selSpec ? buildLogoSvg(selSpec, { ...opts, colors: custom || undefined, markOnly }) : "";
  const pick = (i) => { setSel(i); setCustom(null); };

  const downloadPng = () => {
    const img = new Image();
    img.onload = () => {
      const k = 3, c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      download(c.toDataURL("image/png"), `${(dName || "logo").replace(/\W+/g, "-").toLowerCase()}-logo-${sel + 1}.png`);
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(selSvg);
  };
  const colors = custom || (selSpec ? PALETTES[selSpec.palette] : ["#000", "#000", "#000"]);

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-4 gap-4">
        <div><span className={label}>Brand name</span><input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm" /></div>
        <div><span className={label}>Tagline (optional)</span><input value={tagline} maxLength={40} onChange={(e) => setTagline(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm" /></div>
        <div><span className={label}>Mark style</span>
          <select value={markFilter} onChange={(e) => setMarkFilter(+e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm">
            <option value={-1}>All 20 styles</option>{MARKS.map((m, i) => <option key={m.id} value={i}>{m.id.replace(/-/g, " ")}</option>)}</select></div>
        <div><span className={label}>Palette</span>
          <select value={palFilter} onChange={(e) => setPalFilter(+e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm">
            <option value={-1}>All 25 palettes</option>{PALETTES.map((p, i) => <option key={i} value={i}>Palette {i + 1}</option>)}</select></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-bold text-slate-500">Preview background:</span>
        {["transparent", "#ffffff", "#0f172a"].map((b) => <button key={b} className={bg === b ? btn : btn2} onClick={() => setBg(b)}>{b === "transparent" ? "None" : b === "#ffffff" ? "White" : "Dark"}</button>)}
        <span className="ml-auto text-slate-500 font-semibold">{list.length} logos · page {page + 1}/{pages}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {view.map((s) => (
          <button key={s.index} onClick={() => pick(s.index)} title={`Logo #${s.index + 1}`}
            className={`rounded-2xl border p-2 h-32 flex items-center justify-center overflow-hidden transition hover:shadow-lg hover:-translate-y-0.5 ${sel === s.index ? "border-indigo-500 ring-2 ring-indigo-500/40" : "border-slate-200 dark:border-slate-700"}`}
            style={bg === "transparent" ? checker : { background: bg }}>
            <img alt={`Logo ${s.index + 1}`} loading="lazy" className="max-h-full max-w-full" src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(buildLogoSvg(s, opts))} />
          </button>
        ))}
      </div>
      <div className="flex justify-center gap-2">
        <button className={btn2} disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>← Prev</button>
        <button className={btn2} disabled={page >= pages - 1} onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}>Next →</button>
      </div>

      {selSpec && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => setSel(null)}>
          <div className="bg-white dark:bg-[#131b2e] rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-auto p-5 space-y-4" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Logo details">
            <div className="flex items-center"><h3 className="font-black text-lg text-slate-900 dark:text-white">Logo #{sel + 1}</h3><button className={btn2 + " ml-auto"} onClick={() => setSel(null)}>Close</button></div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex justify-center" style={bg === "transparent" ? checker : { background: bg }}>
              <img alt="Selected logo" className="max-h-60" src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(selSvg)} />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600 dark:text-slate-300">
              {["Primary", "Accent", "Text"].map((l, i) => (
                <label key={l} className="flex items-center gap-1.5">{l}<input type="color" value={colors[i]} onChange={(e) => { const n = [...colors]; n[i] = e.target.value; setCustom(n); }} /></label>
              ))}
              {custom && <button className={btn2} onClick={() => setCustom(null)}>Reset colours</button>}
              <label className="flex items-center gap-1.5 ml-auto"><input type="checkbox" checked={markOnly} onChange={(e) => setMarkOnly(e.target.checked)} /> Icon only</label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={btn} onClick={() => copy(selSvg)}>{copied ? "Copied!" : "Copy SVG code"}</button>
              <button className={btn2} onClick={() => downloadText(selSvg, `${(dName || "logo").replace(/\W+/g, "-").toLowerCase()}-logo-${sel + 1}.svg`)}>Download SVG</button>
              <button className={btn2} onClick={downloadPng}>Download PNG (3×)</button>
            </div>
            <textarea readOnly value={selSvg} className="w-full h-40 font-mono text-[11px] p-3 rounded-2xl bg-slate-900 text-emerald-300 border border-slate-700" onFocus={(e) => e.target.select()} />
            <p className="text-[11px] text-slate-500">Generated from original shapes, free for personal and commercial use. Text uses common system fonts; convert it to outlines in your design app if you need an exact font.</p>
          </div>
        </div>
      )}
    </div>
  );
}
