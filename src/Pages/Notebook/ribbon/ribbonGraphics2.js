// Extra SVG generators: more chart types, 3D-style solids and SmartArt layouts.
// Same contract as ribbonGraphics.js: every function returns plain SVG text (wrapped into <img> by svgImg).
import { chartSvg, smartArtSvg, solidSvg } from "./ribbonGraphics";

const x = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const PALETTES = {
  vivid: ["#4f5cff", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"],
  ocean: ["#0c4a6e", "#0369a1", "#0ea5e9", "#38bdf8", "#7dd3fc", "#14b8a6", "#2dd4bf", "#5eead4"],
  sunset: ["#7c2d12", "#c2410c", "#ea580c", "#f59e0b", "#fbbf24", "#e11d48", "#be185d", "#fb7185"],
  forest: ["#14532d", "#15803d", "#22c55e", "#84cc16", "#a3e635", "#0d9488", "#65a30d", "#4d7c0f"],
  mono: ["#0f172a", "#334155", "#475569", "#64748b", "#94a3b8", "#cbd5e1", "#1e293b", "#7c8aa0"],
  pastel: ["#a5b4fc", "#86efac", "#fcd34d", "#fca5a5", "#c4b5fd", "#67e8f9", "#f9a8d4", "#bef264"],
};
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ""); const n = m ? parseInt(m[1], 16) : 0x4f5cff; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (a) => "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (c, t, k) => toHex(hex(c).map((v, i) => v + (t[i] - v) * k));
export const lighten = (c, k = 0.35) => mix(c, [255, 255, 255], k);
export const darken = (c, k = 0.35) => mix(c, [0, 0, 0], k);
const niceMax = (v) => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1e-9)))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const fmt = (n) => (Math.abs(n) >= 1000 ? `${+(n / 1000).toFixed(1)}k` : `${+n.toFixed(2)}`);
const F = 'font-family="Arial,Helvetica,sans-serif"';
const svgWrap = (W, H, inner, bg = "#fff") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${bg ? `<rect width="${W}" height="${H}" fill="${bg}" rx="10"/>` : ""}${inner}</svg>`;
const wrapText = (t, n = 14) => { const words = String(t).split(/\s+/); const lines = []; let cur = ""; words.forEach((w) => { if ((cur + " " + w).trim().length > n && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }); if (cur) lines.push(cur); return lines.slice(0, 4); };
const txt = (t, cx, cy, fill = "#fff", size = 14, n = 14, weight = 600) => { const ls = wrapText(t, n); return ls.map((l, i) => `<text x="${cx}" y="${cy + (i - (ls.length - 1) / 2) * (size + 3) + size / 3}" text-anchor="middle" ${F} font-size="${size}" font-weight="${weight}" fill="${fill}">${x(l)}</text>`).join(""); };

// ======================= CHARTS =======================
export const CHART_KINDS = [
  ["bar", "Column (clustered)"], ["hbar", "Bar (horizontal)"], ["stacked", "Stacked column"], ["hstacked", "Stacked bar"], ["line", "Line"], ["step", "Step line"], ["area", "Area"], ["scatter", "Scatter (X, Y)"],
  ["bubble", "Bubble (X, Y, size)"], ["pie", "Pie"], ["donut", "Donut"], ["half", "Half donut"], ["rose", "Rose / polar area"], ["radar", "Radar"], ["gauge", "Gauge (first value)"], ["funnel", "Funnel"],
  ["waterfall", "Waterfall"], ["lollipop", "Lollipop"], ["histogram", "Histogram"], ["treemap", "Treemap"], ["heatmap", "Heat map"],
];

export function chartSvgX(kind, title, rows, series = [], opts = {}) {
  const pal = PALETTES[opts.palette] || PALETTES.vivid;
  const showVals = opts.values !== false;
  const C = (i) => pal[i % pal.length];
  const base = ["pie", "donut", "line", "bar", "hbar"];
  if (base.includes(kind) && !opts.palette && opts.values === undefined) return chartSvg(kind, title, rows, series);
  const W = 560, H = 340, L = 56, R = 20, T = title ? 46 : 22, B = 54, iw = W - L - R, ih = H - T - B;
  const ttl = title ? `<text x="${W / 2}" y="27" text-anchor="middle" ${F} font-size="17" font-weight="700" fill="#1e293b">${x(title)}</text>` : "";
  const flat = rows.flatMap((r) => r.values);
  const nS = Math.max(1, ...rows.map((r) => r.values.length));
  const legend = () => (series.length > 1 ? series.map((s, i) => `<rect x="${L + i * 110}" y="${H - 18}" width="12" height="12" rx="2" fill="${C(i)}"/><text x="${L + i * 110 + 17}" y="${H - 8}" ${F} font-size="12" fill="#334155">${x(s)}</text>`).join("") : "");
  const xlabels = (gw) => rows.map((r, i) => `<text x="${L + gw * i + gw / 2}" y="${H - B + 20}" text-anchor="middle" ${F} font-size="12" fill="#334155">${x(r.label.slice(0, 10))}</text>`).join("");
  const grid = (nice, neg = 0) => [0, 1, 2, 3, 4].map((i) => { const y = T + ih - (i / 4) * ih; return `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="#e2e8f0"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" ${F} font-size="11" fill="#64748b">${fmt((nice * i) / 4)}</text>`; }).join("");
  let body = "";

  if (kind === "bar" || kind === "line" || kind === "hbar" || kind === "pie" || kind === "donut") {
    // palette / value-label variants of the classic charts
    if (kind === "pie" || kind === "donut" || kind === "half") { /* handled below */ }
  }

  if (["bar", "stacked", "histogram", "lollipop"].includes(kind)) {
    const stacked = kind === "stacked";
    const max = stacked ? Math.max(1, ...rows.map((r) => r.values.reduce((a, b) => a + b, 0))) : Math.max(1, ...flat);
    const nice = niceMax(max), gw = iw / rows.length;
    body = grid(nice);
    const hist = kind === "histogram"; const bw = hist ? gw / nS : (gw * 0.7) / nS;
    rows.forEach((r, i) => {
      let acc = 0;
      r.values.forEach((v, s) => {
        const h = (Math.abs(v) / nice) * ih;
        if (stacked) { const y = T + ih - acc - h; body += `<rect x="${L + gw * i + gw * 0.18}" y="${y}" width="${gw * 0.64}" height="${h}" fill="${C(s)}"/>`; if (showVals && h > 16) body += `<text x="${L + gw * i + gw / 2}" y="${y + h / 2 + 4}" text-anchor="middle" ${F} font-size="11" fill="#fff">${fmt(v)}</text>`; acc += h; }
        else if (kind === "lollipop") { const cx = L + gw * i + gw / 2 + (s - (nS - 1) / 2) * 14; body += `<line x1="${cx}" y1="${T + ih}" x2="${cx}" y2="${T + ih - h}" stroke="${C(s)}" stroke-width="3"/><circle cx="${cx}" cy="${T + ih - h}" r="8" fill="${C(s)}"/>${showVals ? `<text x="${cx}" y="${T + ih - h - 13}" text-anchor="middle" ${F} font-size="11" fill="#334155">${fmt(v)}</text>` : ""}`; }
        else { const bx = L + gw * i + (hist ? 0 : gw * 0.15) + s * bw; body += `<rect x="${bx}" y="${T + ih - h}" width="${bw - (hist ? 1 : 2)}" height="${h}" rx="${hist ? 0 : 3}" fill="${C(s)}"/>${showVals ? `<text x="${bx + bw / 2}" y="${T + ih - h - 5}" text-anchor="middle" ${F} font-size="11" fill="#334155">${fmt(v)}</text>` : ""}`; }
      });
    });
    body += xlabels(gw) + legend();
  } else if (["hbar", "hstacked"].includes(kind)) {
    const st = kind === "hstacked";
    const max = st ? Math.max(1, ...rows.map((r) => r.values.reduce((a, b) => a + b, 0))) : Math.max(1, ...flat), nice = niceMax(max), bh = ih / rows.length, lw = 80, aw = iw - lw;
    rows.forEach((r, i) => {
      let acc = 0; body += `<text x="${L + lw - 8}" y="${T + i * bh + bh / 2 + 4}" text-anchor="end" ${F} font-size="12" fill="#334155">${x(r.label.slice(0, 12))}</text>`;
      r.values.forEach((v, s) => { const w = (v / nice) * aw; const sub = st ? bh * 0.64 : (bh * 0.7) / nS; const y = T + i * bh + (st ? bh * 0.18 : bh * 0.15 + s * sub); const bx = L + lw + (st ? acc : 0); body += `<rect x="${bx}" y="${y}" width="${w}" height="${sub - 2}" rx="3" fill="${C(st || nS > 1 ? s : i)}"/>${showVals ? `<text x="${bx + w + 5}" y="${y + sub / 2 + 3}" ${F} font-size="11" fill="#334155">${fmt(v)}</text>` : ""}`; if (st) acc += w; });
    });
    body += legend();
  } else if (["line", "step", "area"].includes(kind)) {
    const nice = niceMax(Math.max(1, ...flat)), gw = iw / rows.length;
    body = grid(nice);
    for (let s = 0; s < nS; s++) {
      const pts = rows.map((r, i) => [L + gw * i + gw / 2, T + ih - ((r.values[s] || 0) / nice) * ih]);
      let d = pts.map((p, i) => (i === 0 ? `M${p[0]} ${p[1]}` : kind === "step" ? `H${p[0]} V${p[1]}` : `L${p[0]} ${p[1]}`)).join(" ");
      if (kind === "area") body += `<path d="${d} L${pts[pts.length - 1][0]} ${T + ih} L${pts[0][0]} ${T + ih}Z" fill="${C(s)}" opacity=".25"/>`;
      body += `<path d="${d}" fill="none" stroke="${C(s)}" stroke-width="3" stroke-linejoin="round"/>`;
      pts.forEach((p, i) => { body += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#fff" stroke="${C(s)}" stroke-width="2.5"/>${showVals ? `<text x="${p[0]}" y="${p[1] - 9}" text-anchor="middle" ${F} font-size="11" fill="#334155">${fmt(rows[i].values[s] || 0)}</text>` : ""}`; });
    }
    body += xlabels(gw) + legend();
  } else if (kind === "scatter" || kind === "bubble") {
    const pts = rows.map((r) => ({ l: r.label, x: r.values[0], y: r.values.length > 1 ? r.values[1] : r.values[0], s: r.values[2] || 1 }));
    const px = pts.map((p) => p.x), py = pts.map((p) => p.y); const x0 = Math.min(0, ...px), x1 = niceMax(Math.max(1, ...px)), y1 = niceMax(Math.max(1, ...py)), smax = Math.max(1, ...pts.map((p) => p.s));
    body = grid(y1) + [0, 1, 2, 3, 4].map((i) => `<text x="${L + (iw * i) / 4}" y="${H - B + 20}" text-anchor="middle" ${F} font-size="11" fill="#64748b">${fmt(x0 + ((x1 - x0) * i) / 4)}</text>`).join("");
    pts.forEach((p, i) => { const cx = L + ((p.x - x0) / (x1 - x0 || 1)) * iw, cy = T + ih - (p.y / y1) * ih, r = kind === "bubble" ? 6 + 22 * Math.sqrt(p.s / smax) : 7; body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${C(i)}" opacity=".75" stroke="#fff" stroke-width="1.5"/>${showVals && p.l ? `<text x="${cx}" y="${cy - r - 4}" text-anchor="middle" ${F} font-size="11" fill="#334155">${x(p.l.slice(0, 10))}</text>` : ""}`; });
  } else if (["pie", "donut", "half", "rose"].includes(kind)) {
    const vals = rows.map((r) => Math.max(0, r.values[0] || 0)), tot = vals.reduce((a, b) => a + b, 0) || 1, half = kind === "half";
    const cx = 190, cy = half ? H / 2 + 70 : H / 2 + 14, r0 = half ? 150 : 118; let a0 = half ? Math.PI : -Math.PI / 2; const span = half ? Math.PI : Math.PI * 2;
    const rmax = Math.max(1, ...vals);
    vals.forEach((v, i) => {
      const a1 = a0 + (v / tot) * span, big = a1 - a0 > Math.PI ? 1 : 0;
      const rr = kind === "rose" ? r0 * (0.35 + 0.65 * Math.sqrt(v / rmax)) : r0; const ang = kind === "rose" ? span / vals.length : null;
      const s0 = kind === "rose" ? -Math.PI / 2 + i * ang : a0, s1 = kind === "rose" ? s0 + ang : a1;
      body += `<path d="M${cx} ${cy} L${cx + rr * Math.cos(s0)} ${cy + rr * Math.sin(s0)} A${rr} ${rr} 0 ${kind === "rose" ? 0 : big} 1 ${cx + rr * Math.cos(s1)} ${cy + rr * Math.sin(s1)}Z" fill="${C(i)}" stroke="#fff" stroke-width="2"/>`;
      if (showVals && kind !== "rose" && v / tot > 0.06) { const am = (a0 + a1) / 2, rl = kind === "donut" || half ? r0 * 0.78 : r0 * 0.62; body += `<text x="${cx + rl * Math.cos(am)}" y="${cy + rl * Math.sin(am) + 4}" text-anchor="middle" ${F} font-size="12" font-weight="700" fill="#fff">${Math.round((v / tot) * 100)}%</text>`; }
      a0 = a1;
    });
    if (kind === "donut" || half) body += `<circle cx="${cx}" cy="${cy}" r="${r0 * 0.5}" fill="#fff"/>${half ? `<rect x="${cx - r0}" y="${cy}" width="${r0 * 2}" height="${r0}" fill="#fff"/>` : ""}`;
    body += rows.map((r, i) => `<rect x="380" y="${64 + i * 24}" width="14" height="14" rx="3" fill="${C(i)}"/><text x="402" y="${76 + i * 24}" ${F} font-size="13" fill="#334155">${x(r.label.slice(0, 14))} (${fmt(vals[i])})</text>`).join("");
  } else if (kind === "radar") {
    const cx = 200, cy = H / 2 + 16, r0 = 110, n = rows.length, nice = niceMax(Math.max(1, ...flat));
    const pt = (i, v) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [cx + r0 * (v / nice) * Math.cos(a), cy + r0 * (v / nice) * Math.sin(a)]; };
    [0.25, 0.5, 0.75, 1].forEach((k) => { body += `<polygon points="${rows.map((_, i) => pt(i, nice * k).join(",")).join(" ")}" fill="none" stroke="#cbd5e1"/>`; });
    rows.forEach((r, i) => { const p = pt(i, nice), q = pt(i, nice * 1.18); body += `<line x1="${cx}" y1="${cy}" x2="${p[0]}" y2="${p[1]}" stroke="#e2e8f0"/><text x="${q[0]}" y="${q[1] + 4}" text-anchor="middle" ${F} font-size="12" fill="#334155">${x(r.label.slice(0, 10))}</text>`; });
    for (let s = 0; s < nS; s++) { const pts = rows.map((r, i) => pt(i, r.values[s] || 0).join(",")).join(" "); body += `<polygon points="${pts}" fill="${C(s)}" opacity=".28" stroke="${C(s)}" stroke-width="2.5"/>`; }
    body += legend();
  } else if (kind === "gauge") {
    const v = rows[0].values[0], mx = rows[0].values[1] || 100, k = Math.max(0, Math.min(1, v / mx)), cx = W / 2, cy = H - 70, r0 = 150;
    const arc = (a, b, col) => `<path d="M${cx + r0 * Math.cos(a)} ${cy + r0 * Math.sin(a)} A${r0} ${r0} 0 0 1 ${cx + r0 * Math.cos(b)} ${cy + r0 * Math.sin(b)}" fill="none" stroke="${col}" stroke-width="34"/>`;
    const a = Math.PI + k * Math.PI; body = arc(Math.PI, 2 * Math.PI - 0.001, "#e2e8f0") + arc(Math.PI, a, k < 0.34 ? "#ef4444" : k < 0.67 ? "#f59e0b" : "#10b981") + `<text x="${cx}" y="${cy - 14}" text-anchor="middle" ${F} font-size="44" font-weight="800" fill="#1e293b">${fmt(v)}</text><text x="${cx}" y="${cy + 18}" text-anchor="middle" ${F} font-size="14" fill="#64748b">${x(rows[0].label)} · of ${fmt(mx)}</text>`;
  } else if (kind === "funnel") {
    const vals = rows.map((r) => Math.max(0, r.values[0] || 0)), mx = Math.max(1, ...vals), rh = ih / rows.length, cx = W / 2;
    vals.forEach((v, i) => { const w = (v / mx) * (iw - 40), nw = ((vals[i + 1] ?? v * 0.7) / mx) * (iw - 40), y = T + i * rh; body += `<polygon points="${cx - w / 2},${y} ${cx + w / 2},${y} ${cx + nw / 2},${y + rh - 3} ${cx - nw / 2},${y + rh - 3}" fill="${C(i)}"/>${txt(`${rows[i].label} · ${fmt(v)}`, cx, y + rh / 2 - 1, "#fff", 13, 26)}`; });
  } else if (kind === "waterfall") {
    let run = 0; const steps = rows.map((r) => { const v = r.values[0] || 0; const s = { l: r.label, from: run, to: run + v, v }; run += v; return s; });
    const lo = Math.min(0, ...steps.flatMap((s) => [s.from, s.to])), hi = niceMax(Math.max(1, ...steps.flatMap((s) => [s.from, s.to]), run)), gw = iw / (rows.length + 1);
    const Y = (v) => T + ih - ((v - lo) / (hi - lo || 1)) * ih; body = [0, 1, 2, 3, 4].map((i) => { const v = lo + ((hi - lo) * i) / 4; return `<line x1="${L}" y1="${Y(v)}" x2="${W - R}" y2="${Y(v)}" stroke="#e2e8f0"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" ${F} font-size="11" fill="#64748b">${fmt(v)}</text>`; }).join("");
    steps.forEach((s, i) => { const y0 = Y(Math.max(s.from, s.to)), y1 = Y(Math.min(s.from, s.to)); body += `<rect x="${L + gw * i + gw * 0.15}" y="${y0}" width="${gw * 0.7}" height="${Math.max(2, y1 - y0)}" rx="3" fill="${s.v >= 0 ? "#10b981" : "#ef4444"}"/>${showVals ? `<text x="${L + gw * i + gw / 2}" y="${y0 - 5}" text-anchor="middle" ${F} font-size="11" fill="#334155">${s.v > 0 ? "+" : ""}${fmt(s.v)}</text>` : ""}<text x="${L + gw * i + gw / 2}" y="${H - B + 20}" text-anchor="middle" ${F} font-size="12" fill="#334155">${x(s.l.slice(0, 9))}</text>`; });
    const ti = rows.length; body += `<rect x="${L + gw * ti + gw * 0.15}" y="${Y(Math.max(0, run))}" width="${gw * 0.7}" height="${Math.max(2, Math.abs(Y(run) - Y(0)))}" rx="3" fill="#4f5cff"/><text x="${L + gw * ti + gw / 2}" y="${H - B + 20}" text-anchor="middle" ${F} font-size="12" font-weight="700" fill="#334155">Total</text>`;
  } else if (kind === "treemap") {
    const items = rows.map((r, i) => ({ l: r.label, v: Math.max(0.0001, r.values[0] || 0), i })).sort((a, b) => b.v - a.v);
    const tot = items.reduce((a, b) => a + b.v, 0); const rect = (arr, x0, y0, w, h) => { if (!arr.length) return; if (arr.length === 1) { const it = arr[0]; body += `<rect x="${x0 + 1}" y="${y0 + 1}" width="${Math.max(0, w - 2)}" height="${Math.max(0, h - 2)}" rx="4" fill="${C(it.i)}"/>${w > 50 && h > 26 ? txt(`${it.l} ${fmt(it.v)}`, x0 + w / 2, y0 + h / 2, "#fff", 12, Math.max(6, Math.floor(w / 8))) : ""}`; return; } const sum = arr.reduce((a, b) => a + b.v, 0); let acc = 0, k = 0; while (k < arr.length - 1 && acc + arr[k].v <= sum / 2) { acc += arr[k].v; k++; } if (k === 0) { acc = arr[0].v; k = 1; } const a = arr.slice(0, k), b = arr.slice(k), f = acc / sum; if (w >= h) { rect(a, x0, y0, w * f, h); rect(b, x0 + w * f, y0, w * (1 - f), h); } else { rect(a, x0, y0, w, h * f); rect(b, x0, y0 + h * f, w, h * (1 - f)); } };
    rect(items, L - 30, T, iw + 30, ih); void tot;
  } else if (kind === "heatmap") {
    const cols = nS, rh = ih / rows.length, cw = (iw - 60) / cols, mx = Math.max(1, ...flat), base = C(0);
    rows.forEach((r, i) => { body += `<text x="${L + 50}" y="${T + i * rh + rh / 2 + 4}" text-anchor="end" ${F} font-size="12" fill="#334155">${x(r.label.slice(0, 10))}</text>`; r.values.forEach((v, j) => { body += `<rect x="${L + 56 + j * cw}" y="${T + i * rh}" width="${cw - 2}" height="${rh - 2}" rx="3" fill="${lighten(base, 0.9 - 0.9 * (v / mx))}"/>${showVals ? `<text x="${L + 56 + j * cw + cw / 2}" y="${T + i * rh + rh / 2 + 4}" text-anchor="middle" ${F} font-size="11" fill="${v / mx > 0.55 ? "#fff" : "#1e293b"}">${fmt(v)}</text>` : ""}`; }); });
    body += series.map((s, j) => `<text x="${L + 56 + j * cw + cw / 2}" y="${H - B + 20}" text-anchor="middle" ${F} font-size="12" fill="#334155">${x(s.slice(0, 8))}</text>`).join("");
  } else return chartSvg(kind, title, rows, series);
  return [svgWrap(W, H, ttl + body), W, H];
}

// ======================= 3D-STYLE SOLIDS =======================
export const SOLIDS = [
  ["cube", "Cube"], ["cuboid", "Box (cuboid)"], ["sphere", "Sphere"], ["hemisphere", "Hemisphere"], ["cylinder", "Cylinder"], ["cone", "Cone"], ["pyramid", "Pyramid"], ["tetra", "Tetrahedron"],
  ["prism", "Triangular prism"], ["octa", "Octahedron"], ["torus", "Torus (ring)"], ["capsule", "Capsule"], ["dice", "Dice"], ["steps", "Staircase"], ["bars3d", "3D bar chart"], ["disc", "Disc / coin"],
];
export function solidSvgX(id, c = "#4f5cff") {
  const L1 = lighten(c, 0.45), D1 = darken(c, 0.35), D2 = darken(c, 0.55);
  const defs = `<defs><radialGradient id="rg" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${lighten(c, 0.75)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${D2}"/></radialGradient><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="${D1}"/><stop offset=".45" stop-color="${L1}"/><stop offset="1" stop-color="${D1}"/></linearGradient></defs>`;
  const sh = `<ellipse cx="50" cy="93" rx="30" ry="4" fill="#000" opacity=".16"/>`;
  const B = {
    cube: `${sh}<polygon points="50,8 90,28 50,48 10,28" fill="${L1}"/><polygon points="10,28 50,48 50,92 10,72" fill="${c}"/><polygon points="90,28 50,48 50,92 90,72" fill="${D1}"/>`,
    cuboid: `${sh}<polygon points="30,18 94,18 76,36 12,36" fill="${L1}"/><polygon points="12,36 76,36 76,88 12,88" fill="${c}"/><polygon points="76,36 94,18 94,70 76,88" fill="${D1}"/>`,
    sphere: `<circle cx="50" cy="50" r="42" fill="url(#rg)"/>${sh}`,
    hemisphere: `${sh}<path d="M8 62 A42 42 0 0 1 92 62Z" fill="url(#rg)"/><ellipse cx="50" cy="62" rx="42" ry="11" fill="${D1}"/>`,
    cylinder: `${sh}<path d="M16 24 V76 A34 12 0 0 0 84 76 V24Z" fill="url(#lg)"/><ellipse cx="50" cy="24" rx="34" ry="12" fill="${L1}"/>`,
    cone: `${sh}<path d="M50 6 L88 76 A38 13 0 0 1 12 76Z" fill="url(#lg)"/><ellipse cx="50" cy="76" rx="38" ry="13" fill="${D1}" opacity=".55"/>`,
    pyramid: `${sh}<polygon points="50,6 92,78 50,92 8,78" fill="${c}"/><polygon points="50,6 92,78 50,92" fill="${D1}"/><polygon points="50,6 8,78 50,92" fill="${L1}" opacity=".85"/>`,
    tetra: `${sh}<polygon points="50,8 92,80 30,90" fill="${c}"/><polygon points="50,8 92,80 62,66" fill="${D1}"/><polygon points="50,8 30,90 62,66" fill="${L1}"/>`,
    prism: `${sh}<polygon points="14,80 54,80 34,26" fill="${L1}"/><polygon points="34,26 54,80 90,62 70,12" fill="${c}"/><polygon points="54,80 90,62 90,70 54,90" fill="${D1}" opacity=".0"/><polygon points="54,80 90,62 70,12 34,26" fill="${D1}" opacity=".35"/>`,
    octa: `${sh}<polygon points="50,6 90,50 50,94 10,50" fill="${c}"/><polygon points="50,6 90,50 50,50" fill="${L1}"/><polygon points="50,6 10,50 50,50" fill="${c}"/><polygon points="50,94 90,50 50,50" fill="${D1}"/><polygon points="50,94 10,50 50,50" fill="${D2}"/>`,
    torus: `${sh}<ellipse cx="50" cy="50" rx="42" ry="32" fill="url(#rg)"/><ellipse cx="50" cy="50" rx="19" ry="12" fill="#fff"/><ellipse cx="50" cy="50" rx="19" ry="12" fill="${D2}" opacity=".35"/>`,
    capsule: `${sh}<rect x="26" y="8" width="48" height="84" rx="24" fill="url(#lg)"/><rect x="26" y="44" width="48" height="4" fill="#fff" opacity=".35"/>`,
    dice: `${sh}<polygon points="50,8 90,28 50,48 10,28" fill="${L1}"/><polygon points="10,28 50,48 50,92 10,72" fill="${c}"/><polygon points="90,28 50,48 50,92 90,72" fill="${D1}"/>${[[50, 28]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="3.2" fill="${D2}"/>`).join("")}<circle cx="22" cy="48" r="3.2" fill="#fff"/><circle cx="38" cy="66" r="3.2" fill="#fff"/><circle cx="62" cy="56" r="3.2" fill="#fff"/><circle cx="78" cy="48" r="3.2" fill="#fff"/><circle cx="70" cy="70" r="3.2" fill="#fff"/><circle cx="62" cy="76" r="0" fill="#fff"/>`,
    steps: `${sh}${[0, 1, 2, 3].map((i) => `<polygon points="${8 + i * 20},${74 - i * 16} ${28 + i * 20},${74 - i * 16} ${28 + i * 20},${90} ${8 + i * 20},${90}" fill="${i % 2 ? c : D1}"/><polygon points="${8 + i * 20},${74 - i * 16} ${18 + i * 20},${66 - i * 16} ${38 + i * 20},${66 - i * 16} ${28 + i * 20},${74 - i * 16}" fill="${L1}"/>`).join("")}`,
    bars3d: `${sh}${[[10, 60], [34, 40], [58, 22]].map(([bx, by]) => `<polygon points="${bx},${by} ${bx + 20},${by} ${bx + 20},90 ${bx},90" fill="${c}"/><polygon points="${bx + 20},${by} ${bx + 28},${by - 6} ${bx + 28},84 ${bx + 20},90" fill="${D1}"/><polygon points="${bx},${by} ${bx + 20},${by} ${bx + 28},${by - 6} ${bx + 8},${by - 6}" fill="${L1}"/>`).join("")}`,
    disc: `${sh}<ellipse cx="50" cy="60" rx="40" ry="16" fill="${D1}"/><rect x="10" y="48" width="80" height="12" fill="${D1}"/><ellipse cx="50" cy="48" rx="40" ry="16" fill="url(#rg)"/><ellipse cx="50" cy="48" rx="26" ry="9" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`,
  }[id];
  if (!B) return solidSvg(id, c);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="140" height="140">${defs}${B}</svg>`;
}

// ======================= SMARTART =======================
export const SMART_KINDS = [
  ["process", "Basic process"], ["chevron", "Chevron process"], ["stairs", "Step up (stairs)"], ["timeline", "Timeline"], ["cycle", "Cycle"], ["ring", "Ring cycle"], ["list", "Vertical list"], ["numbered", "Numbered list"],
  ["cards", "Card grid"], ["hierarchy", "Hierarchy (tree)"], ["org", "Org chart (indent with -)"], ["pyramid", "Pyramid"], ["funnel", "Funnel"], ["venn", "Venn (2–4 circles)"], ["matrix", "2×2 matrix (SWOT)"], ["target", "Target rings"], ["radial", "Radial hub"],
];
export function smartArtSvgX(kind, items, opts = {}) {
  const pal = PALETTES[opts.palette] || PALETTES.vivid, C = (i) => pal[i % pal.length];
  const n = Math.max(1, items.length);
  if (["list", "pyramid", "hierarchy"].includes(kind) && !opts.palette) return smartArtSvg(kind, items);
  if (["list", "pyramid", "hierarchy"].includes(kind)) { const [svg, w, h] = smartArtSvg(kind, items); let i = 0; const recolor = svg.replace(/#(4f5cff|10b981|f59e0b|ef4444|8b5cf6|06b6d4|ec4899|84cc16)/gi, (m) => C(["4f5cff", "10b981", "f59e0b", "ef4444", "8b5cf6", "06b6d4", "ec4899", "84cc16"].indexOf(m.slice(1).toLowerCase()))); void i; return [recolor, w, h]; }
  let W = 420, H = 260, b = "";
  if (kind === "process") { const w = 124, g = 40; W = n * w + (n - 1) * g + 20; H = 100; b = items.map((t, i) => { const px = 10 + i * (w + g); return `<rect x="${px}" y="20" width="${w}" height="60" rx="10" fill="${C(i)}"/>${txt(t, px + w / 2, 50, "#fff", 14, 11)}${i < n - 1 ? `<polygon points="${px + w + 8},38 ${px + w + g - 8},50 ${px + w + 8},62" fill="#94a3b8"/>` : ""}`; }).join(""); }
  else if (kind === "cycle") { const R = 105, nr = 38; W = 2 * R + 170; H = 2 * R + 100; const cx = W / 2, cy = H / 2; const pt = (a, r = R) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]; const gap = (nr + 8) / R;
    b = `<defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="#94a3b8"/></marker></defs>` + (n > 1 ? items.map((_, i) => { const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 + gap, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2 - gap; if (a1 <= a0) return ""; const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `<path d="M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1}" fill="none" stroke="#94a3b8" stroke-width="3" marker-end="url(#ah)"/>`; }).join("") : "")
      + items.map((t, i) => { const [px, py] = pt((i / n) * Math.PI * 2 - Math.PI / 2); return `<circle cx="${px}" cy="${py}" r="${nr}" fill="${C(i)}"/>${txt(t, px, py, "#fff", 12, 9)}`; }).join(""); }
  else if (kind === "chevron") { const w = 120, step = 100; W = n * step + 40; H = 100; b = items.map((t, i) => `<polygon points="${10 + i * step},20 ${10 + i * step + w - 30},20 ${10 + i * step + w},50 ${10 + i * step + w - 30},80 ${10 + i * step},80 ${10 + i * step + 30},50" fill="${C(i)}"/>${txt(t, 10 + i * step + w / 2 + 6, 50, "#fff", 12, 9)}`).join(""); }
  else if (kind === "stairs") { const bw = 110; W = n * bw + 30; H = n * 34 + 70; b = items.map((t, i) => { const h = 40 + i * 34; return `<rect x="${10 + i * bw}" y="${H - 10 - h}" width="${bw - 6}" height="${h}" rx="6" fill="${C(i)}"/>${txt(t, 10 + i * bw + (bw - 6) / 2, H - 10 - h + 24, "#fff", 13, 10)}`; }).join(""); }
  else if (kind === "timeline") { const g = 130; W = n * g + 40; H = 190; b = `<line x1="20" y1="95" x2="${W - 20}" y2="95" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>` + items.map((t, i) => { const cx = 20 + g / 2 + i * g, up = i % 2 === 0; return `<line x1="${cx}" y1="95" x2="${cx}" y2="${up ? 62 : 128}" stroke="${C(i)}" stroke-width="3"/><circle cx="${cx}" cy="95" r="11" fill="${C(i)}" stroke="#fff" stroke-width="3"/><rect x="${cx - 55}" y="${up ? 14 : 128}" width="110" height="48" rx="8" fill="${C(i)}"/>${txt(t, cx, (up ? 14 : 128) + 24, "#fff", 12, 14)}`; }).join(""); }
  else if (kind === "ring") { const R = 105, r = 58, cx = R + 110, cy = R + 30; W = 2 * R + 220; H = 2 * R + 60; b = items.map((t, i) => { const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 + 0.03, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2 - 0.03, big = a1 - a0 > Math.PI ? 1 : 0, am = (a0 + a1) / 2; const P = (rr, a) => `${cx + rr * Math.cos(a)} ${cy + rr * Math.sin(a)}`; return `<path d="M${P(R, a0)} A${R} ${R} 0 ${big} 1 ${P(R, a1)} L${P(r, a1)} A${r} ${r} 0 ${big} 0 ${P(r, a0)}Z" fill="${C(i)}"/>${txt(String(i + 1), cx + ((R + r) / 2) * Math.cos(am), cy + ((R + r) / 2) * Math.sin(am), "#fff", 16, 4, 800)}<text x="${cx + (R + 16) * Math.cos(am) + (Math.cos(am) >= 0 ? 4 : -4)}" y="${cy + (R + 16) * Math.sin(am) + 4}" text-anchor="${Math.cos(am) >= 0 ? "start" : "end"}" ${F} font-size="12" fill="#334155">${x(t.slice(0, 18))}</text>`; }).join(""); }
  else if (kind === "numbered") { W = 380; const rh = 52; H = n * (rh + 8) + 12; b = items.map((t, i) => `<rect x="10" y="${10 + i * (rh + 8)}" width="${W - 20}" height="${rh}" rx="10" fill="#f1f5f9" stroke="${C(i)}" stroke-width="2"/><circle cx="40" cy="${10 + i * (rh + 8) + rh / 2}" r="18" fill="${C(i)}"/>${txt(String(i + 1), 40, 10 + i * (rh + 8) + rh / 2, "#fff", 16, 3, 800)}<text x="70" y="${10 + i * (rh + 8) + rh / 2 + 5}" ${F} font-size="15" font-weight="600" fill="#1e293b">${x(t.slice(0, 34))}</text>`).join(""); }
  else if (kind === "cards") { const cols = Math.min(3, Math.ceil(Math.sqrt(n))), cw = 140, ch = 84, rows = Math.ceil(n / cols); W = cols * (cw + 12) + 12; H = rows * (ch + 12) + 12; b = items.map((t, i) => { const px = 12 + (i % cols) * (cw + 12), py = 12 + Math.floor(i / cols) * (ch + 12); return `<rect x="${px}" y="${py}" width="${cw}" height="${ch}" rx="10" fill="#fff" stroke="#e2e8f0"/><rect x="${px}" y="${py}" width="${cw}" height="8" rx="4" fill="${C(i)}"/>${txt(t, px + cw / 2, py + ch / 2 + 6, "#1e293b", 13, 16)}`; }).join(""); }
  else if (kind === "org") { // lines starting with "-" are children of the previous top-level item
    const tops = []; items.forEach((t) => { if (t.startsWith("-")) { if (tops.length) tops[tops.length - 1].k.push(t.replace(/^-+\s*/, "")); } else tops.push({ t, k: [] }); });
    const root = tops[0] || { t: "Root", k: [] }, mids = tops.slice(1), bw = 120, g = 14; const colW = (m) => Math.max(1, 1) * (bw + g);
    W = Math.max(2, mids.length) * colW() + 20; H = 70 + 70 + Math.max(0, ...mids.map((m) => m.k.length)) * 52 + 30; const cx = W / 2;
    b = `<rect x="${cx - 70}" y="10" width="140" height="46" rx="10" fill="${C(0)}"/>${txt(root.t, cx, 33, "#fff", 13, 16)}`;
    mids.forEach((m, i) => { const px = 10 + i * colW() + bw / 2 + (W - 20 - mids.length * colW()) / 2; b += `<path d="M${cx} 56 V80 H${px} V96" fill="none" stroke="#94a3b8" stroke-width="2.5"/><rect x="${px - bw / 2}" y="96" width="${bw}" height="44" rx="10" fill="${C(i + 1)}"/>${txt(m.t, px, 118, "#fff", 12, 14)}`; m.k.forEach((kid, j) => { b += `<line x1="${px}" y1="${140 + j * 52}" x2="${px}" y2="${152 + j * 52}" stroke="#94a3b8" stroke-width="2"/><rect x="${px - bw / 2 + 8}" y="${152 + j * 52}" width="${bw - 16}" height="38" rx="8" fill="${lighten(C(i + 1), 0.78)}" stroke="${C(i + 1)}"/>${txt(kid, px, 171 + j * 52, "#1e293b", 11, 14, 500)}`; }); });
    H = Math.max(H, 150);
  }
  else if (kind === "funnel") { W = 420; const lh = 52; H = n * lh + 20; b = items.map((t, i) => { const top = 10 + i * lh, wt = (1 - i / (n + 0.6)) * (W - 40), wb = (1 - (i + 1) / (n + 0.6)) * (W - 40), cx = W / 2; return `<polygon points="${cx - wt / 2},${top} ${cx + wt / 2},${top} ${cx + wb / 2},${top + lh - 4} ${cx - wb / 2},${top + lh - 4}" fill="${C(i)}"/>${txt(t, cx, top + lh / 2 - 2, "#fff", 14, 24)}`; }).join(""); }
  else if (kind === "venn") { const k = Math.min(4, Math.max(2, n)); const pos = { 2: [[150, 130], [250, 130]], 3: [[150, 110], [250, 110], [200, 190]], 4: [[150, 110], [250, 110], [150, 190], [250, 190]] }[k]; W = 400; H = k > 2 ? 310 : 260; b = pos.map(([cx, cy], i) => `<circle cx="${cx}" cy="${cy}" r="${k > 2 ? 80 : 90}" fill="${C(i)}" fill-opacity=".5" stroke="${C(i)}" stroke-width="2"/>`).join("") + pos.map(([cx, cy], i) => { const ox = (cx - 200) * 0.45, oy = (cy - (k > 2 ? 150 : 130)) * 0.45; return txt(items[i] || "", cx + ox, cy + oy, "#0f172a", 13, 10, 700); }).join(""); }
  else if (kind === "matrix") { const t4 = ["Strengths", "Weaknesses", "Opportunities", "Threats"]; W = 400; H = 300; b = [0, 1, 2, 3].map((i) => { const px = 10 + (i % 2) * 190, py = 10 + Math.floor(i / 2) * 140; const lines = (items[i] || t4[i]).split("|").map((s) => s.trim()); return `<rect x="${px}" y="${py}" width="180" height="130" rx="10" fill="${C(i)}"/>${txt(lines.join(" · "), px + 90, py + 65, "#fff", 14, 18)}`; }).join(""); }
  else if (kind === "target") { W = 380; H = 380; const cx = 190; b = items.slice(0, 6).map((t, i, a) => { const r = 170 - i * (150 / a.length); return `<circle cx="${cx}" cy="190" r="${r}" fill="${C(i)}" stroke="#fff" stroke-width="3"/>${txt(t, cx, 190 - r + 14 + (i === a.length - 1 ? r - 14 : 0), "#fff", 12, 16)}`; }).join(""); }
  else if (kind === "radial") { const hub = items[0] || "Hub", sp = items.slice(1); const R = 120, cx = 230, cy = 170; W = 460; H = 340; b = sp.map((t, i) => { const a = (i / Math.max(1, sp.length)) * Math.PI * 2 - Math.PI / 2, px = cx + R * Math.cos(a), py = cy + R * Math.sin(a); return `<line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="#94a3b8" stroke-width="3"/><ellipse cx="${px}" cy="${py}" rx="60" ry="26" fill="${C(i + 1)}"/>${txt(t, px, py, "#fff", 12, 12)}`; }).join("") + `<circle cx="${cx}" cy="${cy}" r="48" fill="${C(0)}"/>${txt(hub, cx, cy, "#fff", 14, 10, 700)}`; }
  else return smartArtSvg(kind, items);
  return [svgWrap(W, H, b, null), W, H];
}
