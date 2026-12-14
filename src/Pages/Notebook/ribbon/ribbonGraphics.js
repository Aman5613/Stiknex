// SVG generators (shapes, 3D solids, SmartArt, charts) + emoji/symbol data. Output is always an <img src="data:image/svg+xml">
// so it survives the note sanitizer (inline <svg> is stripped) and syncs like any other picture.
const enc = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const x = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const svgImg = (svg, w, h, alt = "") => `<img class="nb-svg" src="${enc(svg)}" alt="${x(alt)}" width="${w}" height="${h}" style="max-width:100%;height:auto">`;

export const SHAPES = [
  ["line", "Line"], ["arrow", "Arrow"], ["darrow", "Double arrow"], ["rect", "Rectangle"], ["round", "Rounded rectangle"], ["ellipse", "Oval"], ["triangle", "Triangle"], ["rtriangle", "Right triangle"],
  ["diamond", "Diamond"], ["pentagon", "Pentagon"], ["hexagon", "Hexagon"], ["star", "Star"], ["heart", "Heart"], ["cloud", "Cloud"], ["bubble", "Speech bubble"], ["cross", "Plus"],
  ["check", "Check mark"], ["chevron", "Chevron"], ["blockarrow", "Block arrow"], ["banner", "Banner"],
];
const P = {
  triangle: "50,6 94,92 6,92", rtriangle: "8,8 8,92 92,92", diamond: "50,4 96,50 50,96 4,50", pentagon: "50,5 96,38 78,94 22,94 4,38", hexagon: "26,8 74,8 98,50 74,92 26,92 2,50",
  star: "50,4 61,38 97,38 68,59 79,94 50,73 21,94 32,59 3,38 39,38", cross: "36,6 64,6 64,36 94,36 94,64 64,64 64,94 36,94 36,64 6,64 6,36 36,36", chevron: "6,10 62,10 94,50 62,90 6,90 38,50",
  blockarrow: "4,34 56,34 56,10 96,50 56,90 56,66 4,66", banner: "4,20 96,20 84,50 96,80 4,80 16,50",
};
export function shapeSvg(id, fill = "#4f5cff", stroke = "#1e293b") {
  const sw = 3; let body = "";
  if (id === "line") return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 20" width="200" height="20"><line x1="4" y1="10" x2="196" y2="10" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/></svg>`;
  if (id === "arrow" || id === "darrow") return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 30" width="200" height="30"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="${stroke}"/></marker></defs><line x1="10" y1="15" x2="186" y2="15" stroke="${stroke}" stroke-width="3" marker-end="url(#a)"${id === "darrow" ? ' marker-start="url(#a)"' : ""}/></svg>`;
  if (id === "rect") body = `<rect x="4" y="14" width="92" height="72" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  else if (id === "round") body = `<rect x="4" y="14" width="92" height="72" rx="16" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  else if (id === "ellipse") body = `<ellipse cx="50" cy="50" rx="46" ry="36" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  else if (id === "heart") body = `<path d="M50 90 C8 58 6 22 30 16 C42 13 50 22 50 30 C50 22 58 13 70 16 C94 22 92 58 50 90Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  else if (id === "cloud") body = `<path d="M26 78 C6 78 4 50 24 48 C22 24 52 14 62 34 C80 24 98 44 86 58 C100 62 94 78 78 78Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  else if (id === "bubble") body = `<path d="M10 12 H90 Q96 12 96 18 V62 Q96 68 90 68 H44 L24 90 L28 68 H10 Q4 68 4 62 V18 Q4 12 10 12Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  else if (id === "check") body = `<polyline points="12,54 38,80 90,18" fill="none" stroke="${fill}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
  else body = `<polygon points="${P[id] || P.triangle}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="120" height="120">${body}</svg>`;
}
export function solidSvg(id, c = "#4f5cff") {
  const defs = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}"/></linearGradient><radialGradient id="r" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="${c}"/><stop offset="1" stop-color="#0f172a"/></radialGradient></defs>`;
  const body = {
    cube: `<polygon points="50,8 90,28 50,48 10,28" fill="${c}" opacity=".6"/><polygon points="10,28 50,48 50,92 10,72" fill="${c}"/><polygon points="90,28 50,48 50,92 90,72" fill="#0f172a" opacity=".45"/>`,
    sphere: `<circle cx="50" cy="50" r="42" fill="url(#r)"/><ellipse cx="50" cy="92" rx="30" ry="4" fill="#000" opacity=".15"/>`,
    cylinder: `<path d="M16 22 V76 A34 12 0 0 0 84 76 V22Z" fill="url(#g)"/><ellipse cx="50" cy="22" rx="34" ry="12" fill="${c}" opacity=".7"/>`,
    pyramid: `<polygon points="50,6 92,80 50,94 8,80" fill="url(#g)"/><polygon points="50,6 92,80 50,94" fill="#0f172a" opacity=".3"/>`,
  }[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="120" height="120">${defs}${body}</svg>`;
}

const PALETTE = ["#4f5cff", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
const wrap = (t, n = 14) => { const words = String(t).split(/\s+/); const lines = []; let cur = ""; words.forEach((w) => { if ((cur + " " + w).trim().length > n) { if (cur) lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }); if (cur) lines.push(cur); return lines.slice(0, 3); };
const label = (t, cx, cy, fill = "#fff", size = 14, n = 14) => { const ls = wrap(t, n); return ls.map((l, i) => `<text x="${cx}" y="${cy + (i - (ls.length - 1) / 2) * (size + 2) + size / 3}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${size}" fill="${fill}">${x(l)}</text>`).join(""); };

export function smartArtSvg(kind, items) {
  const n = Math.max(1, items.length);
  if (kind === "process") {
    const w = 130, g = 34, W = n * w + (n - 1) * g + 20, H = 100;
    const b = items.map((t, i) => `<rect x="${10 + i * (w + g)}" y="20" width="${w}" height="60" rx="10" fill="${PALETTE[i % 8]}"/>${label(t, 10 + i * (w + g) + w / 2, 50)}${i < n - 1 ? `<polygon points="${10 + i * (w + g) + w + 6},50 ${10 + i * (w + g) + w + g - 6},38 ${10 + i * (w + g) + w + g - 6},62" fill="#94a3b8"/>` : ""}`).join("");
    return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${b}</svg>`, W, H];
  }
  if (kind === "cycle") {
    const R = 110, W = 2 * R + 160, H = 2 * R + 90, cx = W / 2, cy = H / 2;
    const pts = items.map((t, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [cx + R * Math.cos(a), cy + R * Math.sin(a), t, i]; });
    const arcs = pts.map((p, i) => { const q = pts[(i + 1) % n]; return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#94a3b8" stroke-width="3" stroke-dasharray="6 5"/>`; }).join("");
    const nodes = pts.map((p) => `<ellipse cx="${p[0]}" cy="${p[1]}" rx="64" ry="30" fill="${PALETTE[p[3] % 8]}"/>${label(p[2], p[0], p[1], "#fff", 13, 13)}`).join("");
    return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${arcs}${nodes}</svg>`, W, H];
  }
  if (kind === "list") {
    const W = 360, rh = 54, H = n * (rh + 10) + 10;
    const b = items.map((t, i) => `<rect x="10" y="${10 + i * (rh + 10)}" width="${W - 20}" height="${rh}" rx="10" fill="${PALETTE[i % 8]}"/>${label(t, W / 2, 10 + i * (rh + 10) + rh / 2, "#fff", 15, 38)}`).join("");
    return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${b}</svg>`, W, H];
  }
  if (kind === "pyramid") {
    const W = 420, lh = 56, H = n * lh + 20;
    const b = items.map((t, i) => { const top = 10 + i * lh; const wt = ((i) / n) * (W - 40), wb = ((i + 1) / n) * (W - 40); const cx = W / 2; return `<polygon points="${cx - wt / 2},${top} ${cx + wt / 2},${top} ${cx + wb / 2},${top + lh - 4} ${cx - wb / 2},${top + lh - 4}" fill="${PALETTE[i % 8]}"/>${label(t, cx, top + lh / 2, "#fff", 14, 22)}`; }).join("");
    return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${b}</svg>`, W, H];
  }
  // hierarchy: first = root, rest = children
  const kids = items.slice(1), kw = 120, g = 16, W = Math.max(kids.length, 1) * (kw + g) + 20, H = 190, cx = W / 2;
  const root = `<rect x="${cx - 70}" y="14" width="140" height="48" rx="10" fill="${PALETTE[0]}"/>${label(items[0] || "Root", cx, 38, "#fff", 14, 16)}`;
  const ch = kids.map((t, i) => { const px = 10 + i * (kw + g) + kw / 2; return `<path d="M${cx} 62 V92 H${px} V112" fill="none" stroke="#94a3b8" stroke-width="2.5"/><rect x="${px - kw / 2}" y="112" width="${kw}" height="52" rx="10" fill="${PALETTE[(i + 1) % 8]}"/>${label(t, px, 138, "#fff", 13, 14)}`; }).join("");
  return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${root}${ch}</svg>`, W, H];
}

/** rows: [{label, values:[n,...]}], series: names[] */
export function chartSvg(kind, title, rows, series = []) {
  const W = 560, H = 340, L = 56, R = 20, T = title ? 44 : 20, B = 54;
  const iw = W - L - R, ih = H - T - B;
  const max = Math.max(1, ...rows.flatMap((r) => r.values)), nice = niceMax(max);
  let body = "";
  const ttl = title ? `<text x="${W / 2}" y="26" text-anchor="middle" font-family="Arial" font-size="17" font-weight="700" fill="#1e293b">${x(title)}</text>` : "";
  if (kind === "pie" || kind === "donut") {
    const vals = rows.map((r) => Math.max(0, r.values[0] || 0)), tot = vals.reduce((a, b) => a + b, 0) || 1;
    const cx = 190, cy = H / 2 + 14, r0 = 118; let a0 = -Math.PI / 2;
    const slices = vals.map((v, i) => { const a1 = a0 + (v / tot) * Math.PI * 2; const big = a1 - a0 > Math.PI ? 1 : 0; const p = `M${cx} ${cy} L${cx + r0 * Math.cos(a0)} ${cy + r0 * Math.sin(a0)} A${r0} ${r0} 0 ${big} 1 ${cx + r0 * Math.cos(a1)} ${cy + r0 * Math.sin(a1)}Z`; a0 = a1; return `<path d="${p}" fill="${PALETTE[i % 8]}" stroke="#fff" stroke-width="2"/>`; }).join("");
    const hole = kind === "donut" ? `<circle cx="${cx}" cy="${cy}" r="${r0 * 0.55}" fill="#fff"/>` : "";
    const leg = rows.map((r, i) => `<rect x="360" y="${70 + i * 24}" width="14" height="14" rx="3" fill="${PALETTE[i % 8]}"/><text x="382" y="${82 + i * 24}" font-family="Arial" font-size="13" fill="#334155">${x(r.label)} (${Math.round((vals[i] / tot) * 100)}%)</text>`).join("");
    body = slices + hole + leg;
  } else if (kind === "hbar") {
    const bh = ih / rows.length;
    body = rows.map((r, i) => { const bw = (r.values[0] / nice) * iw; return `<rect x="${L + 70}" y="${T + i * bh + bh * 0.18}" width="${(bw * (iw - 70)) / iw}" height="${bh * 0.64}" rx="4" fill="${PALETTE[i % 8]}"/><text x="${L + 62}" y="${T + i * bh + bh / 2 + 4}" text-anchor="end" font-family="Arial" font-size="12" fill="#334155">${x(r.label.slice(0, 12))}</text><text x="${L + 76 + (bw * (iw - 70)) / iw}" y="${T + i * bh + bh / 2 + 4}" font-family="Arial" font-size="12" fill="#334155">${r.values[0]}</text>`; }).join("");
  } else {
    const grid = [0, 1, 2, 3, 4].map((i) => { const y = T + ih - (i / 4) * ih; return `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="#e2e8f0"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" font-family="Arial" font-size="11" fill="#64748b">${+(nice * i / 4).toFixed(2)}</text>`; }).join("");
    const nS = Math.max(1, ...rows.map((r) => r.values.length)), gw = iw / rows.length;
    if (kind === "line") {
      const lines = Array.from({ length: nS }, (_, s) => { const pts = rows.map((r, i) => [L + gw * i + gw / 2, T + ih - ((r.values[s] || 0) / nice) * ih]); return `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${PALETTE[s % 8]}" stroke-width="3" stroke-linejoin="round"/>${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${PALETTE[s % 8]}"/>`).join("")}`; }).join("");
      body = grid + lines;
    } else {
      const bw = (gw * 0.7) / nS;
      body = grid + rows.map((r, i) => r.values.map((v, s) => { const h = (v / nice) * ih; return `<rect x="${L + gw * i + gw * 0.15 + s * bw}" y="${T + ih - h}" width="${bw - 2}" height="${h}" rx="3" fill="${PALETTE[s % 8]}"/>`; }).join("")).join("");
    }
    body += rows.map((r, i) => `<text x="${L + gw * i + gw / 2}" y="${H - B + 20}" text-anchor="middle" font-family="Arial" font-size="12" fill="#334155">${x(r.label.slice(0, 10))}</text>`).join("");
    if (series.length > 1) body += series.map((s, i) => `<rect x="${L + i * 110}" y="${H - 18}" width="12" height="12" rx="2" fill="${PALETTE[i % 8]}"/><text x="${L + i * 110 + 17}" y="${H - 8}" font-family="Arial" font-size="12" fill="#334155">${x(s)}</text>`).join("");
  }
  return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff" rx="10"/>${ttl}${body}</svg>`, W, H];
}
function niceMax(v) { const p = Math.pow(10, Math.floor(Math.log10(v))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

export const EMOJI = {
  Smileys: "😀 😃 😄 😁 😆 😅 🤣 😂 🙂 😉 😊 😇 🥰 😍 🤩 😘 😋 😛 😜 🤪 🤔 🤨 😐 😑 😶 🙄 😏 😴 🤤 😷 🤒 🤯 😎 🤓 😕 😟 😮 😲 😳 🥺 😢 😭 😱 😡 😤 🥳".split(" "),
  Gestures: "👍 👎 👌 ✌️ 🤞 🤟 🤘 👈 👉 👆 👇 ☝️ ✋ 🖐️ 👋 🤝 🙏 👏 🙌 💪 ✍️".split(" "),
  Objects: "💡 📌 📎 ✏️ 📝 📚 📖 📅 🗓️ ⏰ ⌛ 💻 📱 🔑 🔒 🔔 📣 🎯 🏆 🎁 💰 📈 📉 🧩 🔧 🔍 📦 ✉️ 🗂️ 🧠".split(" "),
  Symbols: "✅ ❌ ⚠️ ❗ ❓ ⭐ 🌟 ✨ 🔥 💯 ➕ ➖ ➡️ ⬅️ ⬆️ ⬇️ 🔄 ♻️ ❤️ 💙 💚 💛 🟢 🔴 🔵 ⚡ 🚀".split(" "),
  Nature: "🌞 🌙 ⭐ ☁️ 🌧️ ⛈️ ❄️ 🌈 🌳 🌸 🌻 🍀 🐶 🐱 🐼 🦁 🐘 🦋 🐝 🌍".split(" "),
  Food: "🍎 🍌 🍇 🍉 🍓 🍕 🍔 🍟 🍜 🍣 🍰 🍪 ☕ 🍵 🥤 🍺".split(" "),
};
export const SYMBOLS = {
  Greek: "α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω Α Β Γ Δ Ε Ζ Η Θ Λ Ξ Π Σ Φ Ψ Ω".split(" "),
  Math: "± × ÷ ≠ ≈ ≤ ≥ ∞ √ ∛ ∑ ∏ ∫ ∂ ∇ ∈ ∉ ⊂ ⊃ ∪ ∩ ∧ ∨ ¬ ∀ ∃ ∅ ° ′ ″ ‰ ² ³ ½ ⅓ ¼ ¾".split(" "),
  Arrows: "← → ↑ ↓ ↔ ↕ ⇐ ⇒ ⇑ ⇓ ⇔ ↩ ↪ ↺ ↻ ➔ ➜ ➤ ➥ ➦".split(" "),
  Currency: "$ € £ ¥ ₹ ₽ ₩ ₺ ¢ ₿ ₫ ₪ ฿".split(" "),
  Shapes: "■ □ ▪ ▫ ▲ △ ▼ ▽ ◆ ◇ ○ ● ◎ ★ ☆ ♠ ♣ ♥ ♦ ✓ ✔ ✗ ✘ ☑ ☒ © ® ™ § ¶ † ‡ • … – — « » “ ” ‘ ’".split(" "),
  Letters: "à á â ã ä å æ ç è é ê ë ì í î ï ñ ò ó ô õ ö ø ù ú û ü ý ÿ ß ñ Ç É Ü Ö Ä".split(" "),
};
