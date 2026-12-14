/**
 * Procedural SVG logo generator: 20 mark templates x 25 palettes = 500 unique logos.
 * Pure functions (no DOM) so they can be unit-tested in node.
 */

export const PALETTES = [
  ["#4F46E5", "#06B6D4", "#0F172A"], ["#EF4444", "#F59E0B", "#111827"], ["#10B981", "#065F46", "#052E2B"],
  ["#EC4899", "#8B5CF6", "#1E1B4B"], ["#0EA5E9", "#1D4ED8", "#0B1B3A"], ["#F97316", "#FACC15", "#1F1300"],
  ["#14B8A6", "#6366F1", "#0B1020"], ["#111827", "#6B7280", "#111827"], ["#7C3AED", "#F472B6", "#2E1065"],
  ["#22C55E", "#84CC16", "#14291A"], ["#E11D48", "#FB7185", "#3B0A18"], ["#2563EB", "#38BDF8", "#0A1F44"],
  ["#D97706", "#92400E", "#2B1704"], ["#0D9488", "#99F6E4", "#042F2E"], ["#9333EA", "#C084FC", "#2A0A4A"],
  ["#DC2626", "#1F2937", "#111111"], ["#16A34A", "#FDE047", "#0C2A14"], ["#0284C7", "#F43F5E", "#082F49"],
  ["#475569", "#CBD5E1", "#0F172A"], ["#BE185D", "#FDBA74", "#3A0820"], ["#4338CA", "#A5B4FC", "#14124A"],
  ["#059669", "#34D399", "#022C22"], ["#EA580C", "#7C2D12", "#2A1005"], ["#1E293B", "#F59E0B", "#0F172A"],
  ["#6D28D9", "#22D3EE", "#1B0A3A"],
];

const FONTS = [
  "Inter, Segoe UI, Arial, sans-serif",
  "Georgia, 'Times New Roman', serif",
  "'Trebuchet MS', Verdana, sans-serif",
  "'Courier New', monospace",
  "Impact, 'Arial Black', sans-serif",
];
const WEIGHTS = [700, 800, 600, 700, 400];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pts = (arr) => arr.map((p) => p.join(",")).join(" ");
const poly = (n, r, cx = 50, cy = 50, rot = -90) => Array.from({ length: n }, (_, i) => {
  const a = ((rot + (360 / n) * i) * Math.PI) / 180;
  return [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)];
});
const star = (n, ro, ri) => {
  const out = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro;
    const a = ((-90 + (180 / n) * i) * Math.PI) / 180;
    out.push([+(50 + r * Math.cos(a)).toFixed(2), +(50 + r * Math.sin(a)).toFixed(2)]);
  }
  return out;
};
const letterEl = (L, fill, f, size = 44, y = 66) =>
  `<text x="50" y="${y}" text-anchor="middle" font-family="${esc(f)}" font-size="${size}" font-weight="800" fill="${fill}">${esc(L)}</text>`;

/** 20 mark templates. Each returns inner SVG for a 100x100 box. a=primary b=secondary d=dark */
export const MARKS = [
  { id: "circle-badge", fn: (a, b, d, L, f) => `<circle cx="50" cy="50" r="46" fill="${a}"/><circle cx="50" cy="50" r="38" fill="none" stroke="${b}" stroke-width="3"/>${letterEl(L, "#fff", f)}` },
  { id: "rounded-square", fn: (a, b, d, L, f) => `<rect x="6" y="6" width="88" height="88" rx="22" fill="${a}"/><rect x="6" y="56" width="88" height="38" rx="0" fill="${b}" opacity=".35"/>${letterEl(L, "#fff", f)}` },
  { id: "hexagon", fn: (a, b, d, L, f) => `<polygon points="${pts(poly(6, 46))}" fill="${a}"/><polygon points="${pts(poly(6, 36))}" fill="none" stroke="${b}" stroke-width="3"/>${letterEl(L, "#fff", f, 38, 63)}` },
  { id: "shield", fn: (a, b, d, L, f) => `<path d="M50 5 L90 18 V50 C90 74 70 90 50 96 C30 90 10 74 10 50 V18 Z" fill="${a}"/><path d="M50 5 L90 18 V50 C90 74 70 90 50 96 Z" fill="${b}" opacity=".3"/>${letterEl(L, "#fff", f, 40, 62)}` },
  { id: "diamond-stack", fn: (a, b) => `<rect x="22" y="22" width="56" height="56" rx="6" transform="rotate(45 50 50)" fill="${a}"/><rect x="34" y="34" width="32" height="32" rx="4" transform="rotate(45 50 50)" fill="${b}"/>` },
  { id: "venn", fn: (a, b, d) => `<circle cx="36" cy="40" r="26" fill="${a}" opacity=".85"/><circle cx="64" cy="40" r="26" fill="${b}" opacity=".85"/><circle cx="50" cy="64" r="26" fill="${d}" opacity=".75"/>` },
  { id: "ring-dot", fn: (a, b) => `<circle cx="50" cy="50" r="38" fill="none" stroke="${a}" stroke-width="14"/><circle cx="50" cy="50" r="13" fill="${b}"/>` },
  { id: "rising-bars", fn: (a, b) => `<rect x="10" y="58" width="18" height="32" rx="4" fill="${b}"/><rect x="34" y="40" width="18" height="50" rx="4" fill="${a}"/><rect x="58" y="22" width="18" height="68" rx="4" fill="${b}"/><rect x="82" y="6" width="12" height="84" rx="4" fill="${a}"/>` },
  { id: "leaf", fn: (a, b) => `<path d="M50 94 C14 80 10 36 50 6 C90 36 86 80 50 94 Z" fill="${a}"/><path d="M50 90 V30" stroke="${b}" stroke-width="5" stroke-linecap="round"/><path d="M50 62 L68 46 M50 74 L32 58" stroke="${b}" stroke-width="4" stroke-linecap="round"/>` },
  { id: "mountain", fn: (a, b) => `<polygon points="4,88 38,22 58,56 70,38 96,88" fill="${a}"/><polygon points="38,22 48,42 30,42" fill="${b}"/><circle cx="76" cy="20" r="9" fill="${b}"/>` },
  { id: "starburst", fn: (a, b) => `<polygon points="${pts(star(8, 47, 28))}" fill="${a}"/><circle cx="50" cy="50" r="14" fill="${b}"/>` },
  { id: "waves", fn: (a, b, d) => `<circle cx="50" cy="50" r="46" fill="${a}"/><path d="M8 44 Q22 30 36 44 T64 44 T92 44" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M8 62 Q22 48 36 62 T64 62 T92 62" fill="none" stroke="${b}" stroke-width="6" stroke-linecap="round"/>` },
  { id: "gear", fn: (a, b) => `<polygon points="${pts(star(8, 46, 36))}" fill="${a}"/><circle cx="50" cy="50" r="22" fill="#fff"/><circle cx="50" cy="50" r="11" fill="${b}"/>` },
  { id: "cube", fn: (a, b, d) => `<polygon points="50,6 90,28 50,50 10,28" fill="${b}"/><polygon points="10,28 50,50 50,94 10,72" fill="${a}"/><polygon points="90,28 50,50 50,94 90,72" fill="${d}" opacity=".85"/>` },
  { id: "chevrons", fn: (a, b) => `<path d="M14 24 L50 52 L86 24" fill="none" stroke="${a}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 52 L50 80 L86 52" fill="none" stroke="${b}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>` },
  { id: "pie", fn: (a, b, d) => `<circle cx="50" cy="50" r="44" fill="${a}"/><path d="M50 50 L50 6 A44 44 0 0 1 94 50 Z" fill="${b}"/><path d="M50 50 L94 50 A44 44 0 0 1 62 92 Z" fill="${d}" opacity=".8"/>` },
  { id: "drop", fn: (a, b) => `<path d="M50 6 C50 6 16 46 16 64 A34 34 0 0 0 84 64 C84 46 50 6 50 6 Z" fill="${a}"/><path d="M34 64 A16 16 0 0 0 50 80" fill="none" stroke="${b}" stroke-width="6" stroke-linecap="round"/>` },
  { id: "arcs", fn: (a, b) => `<path d="M10 70 A40 40 0 0 1 90 70" fill="none" stroke="${a}" stroke-width="10" stroke-linecap="round"/><path d="M26 70 A24 24 0 0 1 74 70" fill="none" stroke="${b}" stroke-width="10" stroke-linecap="round"/><circle cx="50" cy="70" r="7" fill="${a}"/>` },
  { id: "plus", fn: (a, b) => `<rect x="38" y="8" width="24" height="84" rx="9" fill="${a}"/><rect x="8" y="38" width="84" height="24" rx="9" fill="${b}"/>` },
  { id: "bolt", fn: (a, b) => `<circle cx="50" cy="50" r="46" fill="${b}" opacity=".25"/><polygon points="58,4 22,56 46,56 38,96 78,40 54,40" fill="${a}"/>` },
];

export const LAYOUTS = ["horizontal", "stacked", "mark-only"];

export function initialsOf(name) {
  const w = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "S";
  return (w.length === 1 ? w[0].slice(0, 1) : w[0][0]).toUpperCase();
}

/** Build the logo spec for index 0..499 (deterministic). */
export function logoSpec(i) {
  const idx = ((i % 500) + 500) % 500;
  const t = idx % MARKS.length;
  const p = Math.floor(idx / MARKS.length) % PALETTES.length;
  const layout = LAYOUTS[(idx + p) % 2]; // 0=horizontal,1=stacked (mark-only is offered as a toggle)
  const fontIdx = (idx * 3 + p) % FONTS.length;
  return { index: idx, template: t, palette: p, layout, fontIdx };
}

export function buildLogoSvg(spec, { name = "Brand", tagline = "", colors, markOnly = false, bg = "transparent" } = {}) {
  const s = typeof spec === "number" ? logoSpec(spec) : spec;
  const [a, b, d] = colors || PALETTES[s.palette];
  const font = FONTS[s.fontIdx], weight = WEIGHTS[s.fontIdx];
  const L = initialsOf(name);
  const mark = MARKS[s.template].fn(a, b, d, L, font);
  const nm = esc(String(name || "Brand").slice(0, 28));
  const tg = esc(String(tagline || "").slice(0, 40));
  const bgRect = (w, h) => (bg && bg !== "transparent" ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : "");
  const head = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${nm} logo">`;
  if (markOnly || s.layout === "mark-only") return `${head(120, 120)}${bgRect(120, 120)}<g transform="translate(10 10)">${mark}</g></svg>`;
  const nameSize = Math.max(18, Math.min(34, Math.floor(300 / Math.max(6, nm.length) * 1.15)));
  if (s.layout === "stacked") {
    return `${head(280, 220)}${bgRect(280, 220)}<g transform="translate(90 10) scale(1)">${mark}</g>` +
      `<text x="140" y="158" text-anchor="middle" font-family="${esc(font)}" font-size="${nameSize}" font-weight="${weight}" fill="${d}">${nm}</text>` +
      (tg ? `<text x="140" y="184" text-anchor="middle" font-family="${esc(font)}" font-size="13" letter-spacing="2" fill="${a}">${tg.toUpperCase()}</text>` : "") + `</svg>`;
  }
  return `${head(360, 120)}${bgRect(360, 120)}<g transform="translate(10 10)">${mark}</g>` +
    `<text x="125" y="${tg ? 62 : 70}" font-family="${esc(font)}" font-size="${nameSize}" font-weight="${weight}" fill="${d}">${nm}</text>` +
    (tg ? `<text x="126" y="86" font-family="${esc(font)}" font-size="12" letter-spacing="2" fill="${a}">${tg.toUpperCase()}</text>` : "") + `</svg>`;
}

export const LOGO_COUNT = 500;
