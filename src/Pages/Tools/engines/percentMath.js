// Pure percentage maths (no React). Fixes: divide-by-zero shown as "0", % change from 0 shown as 0%,
// discount > 100% producing negative/odd totals, float drift (1.005 -> 1) and "+0%".
export const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/** Round half away from zero to `d` decimals without binary-float surprises (1.005 -> 1.01). */
export function round(n, d = 2) {
  if (!Number.isFinite(n)) return n;
  const s = String(n);
  if (/e/i.test(s)) return Number(n.toFixed(Math.min(d, 20)));
  const sign = n < 0 ? -1 : 1;
  return sign * Number(Math.round(Number(`${Math.abs(n)}e${d}`)) + `e-${d}`);
}

export const percentOf = (p, v) => round((num(p) / 100) * num(v), 4);

/** X is what % of Y. Returns null when Y = 0 (undefined, not "0%"). */
export function whatPercent(x, y) {
  const yy = num(y);
  if (yy === 0) return null;
  return round((num(x) / yy) * 100, 4);
}

/** % change from -> to. percent is null when `from` is 0 (undefined). */
export function percentChange(from, to) {
  const f = num(from); const t = num(to);
  const diff = round(t - f, 4);
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'same';
  if (f === 0) return { diff, percent: null, direction };
  return { diff, percent: round(((t - f) / Math.abs(f)) * 100, 2), direction };
}

/** Discount then tip (tip on discounted price). Works in integer cents so totals always add up. */
export function discountTip(bill, discountPct, tipPct) {
  const b = Math.max(0, num(bill));
  const d = Math.min(100, Math.max(0, num(discountPct)));
  const t = Math.max(0, num(tipPct));
  const cents = Math.round(b * 100);
  const discC = Math.round((cents * d) / 100);
  const afterC = cents - discC;
  const tipC = Math.round((afterC * t) / 100);
  return {
    discountAmount: discC / 100,
    priceAfterDiscount: afterC / 100,
    tipAmount: tipC / 100,
    finalTotal: (afterC + tipC) / 100,
  };
}

export const fmtPercentChange = (r) =>
  r.percent === null ? 'N/A' : `${r.direction === 'up' ? '+' : ''}${r.percent}%`;
