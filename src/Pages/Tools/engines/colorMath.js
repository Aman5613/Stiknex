// Pure colour helpers. Fixes: partial hex while typing ("#4F5CF") turned the whole UI black, 7-digit hex
// passed validation then parsed as black, opaque colours were copied as 8-digit (#4F5CFFFF) and the
// Tailwind class used the 8-digit form.
const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** -> '#rrggbbaa' (lowercase) or null if not a complete valid hex. */
export function normalizeHex(input) {
  const m = HEX.exec(String(input || '').trim());
  if (!m) return null;
  let h = m[1].toLowerCase();
  if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
  if (h.length === 6) h += 'ff';
  return `#${h}`;
}

export function hexToRgba(hex8) {
  const h = hex8.replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16),
    a: Math.round((parseInt(h.slice(6, 8), 16) / 255) * 100) / 100,
    aByte: parseInt(h.slice(6, 8), 16),
  };
}

export function rgbToHsl({ r, g, b }) {
  const rn = r / 255; const gn = g / 255; const bn = b / 255;
  const max = Math.max(rn, gn, bn); const min = Math.min(rn, gn, bn);
  let h = 0; let s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** Everything the UI prints for a colour. `fallback` is used while the typed value is incomplete. */
export function describeColor(input, fallback = '#4f5cff') {
  const hex8 = normalizeHex(input) || normalizeHex(fallback);
  const rgb = hexToRgba(hex8); const hsl = rgbToHsl(rgb);
  const opaque = rgb.aByte === 255;
  const hex = opaque ? hex8.slice(0, 7) : hex8;
  return {
    valid: normalizeHex(input) !== null, hex8, hex, rgb, hsl,
    rgbString: opaque ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${rgb.a})`,
    hslString: opaque ? `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` : `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${rgb.a})`,
    tailwindBg: `bg-[${hex}]`,
  };
}
