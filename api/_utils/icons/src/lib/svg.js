import { replaceIDs } from '@iconify/utils';

// Short public class: <i class="sx sx-apple">. When two sets have the same icon name the long form sx-<set>-<name> also works.
export const iconClass = (_set, name) => `sx-${name}`;
export const iconClassFull = (set, name) => `sx-${set}-${name}`;

const COLOR_RE = /^(#[0-9a-f]{3,8}|[a-z]{3,20}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\))$/i;
export const safeColor = (c) => (c && COLOR_RE.test(String(c).trim()) ? String(c).trim() : null);
export const clampInt = (v, min, max, d) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

/** Remove anything executable from an svg body (done at ingest AND defensively at serve time). */
export function sanitizeBody(body = '') {
  return body
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/javascript:/gi, '');
}

export function detectStyle(body = '') {
  if (/currentColor/i.test(body)) return 'mono';
  if (/(fill|stroke|stop-color)\s*=\s*"(#|rgb|url\()/i.test(body) || /<(linearGradient|radialGradient)/i.test(body)) return 'color';
  return 'mono'; // plain paths (simple-icons) inherit fill => treat as mono
}

/**
 * Build a standalone svg string from a stored icon document.
 * opts: size (px) | color | strokeWidth | inline (1em + unique ids, for embedding in html lists)
 */
export function buildSvg(doc, { size, color, strokeWidth, inline = false } = {}) {
  let body = sanitizeBody(doc.body);
  if (inline && /\sid="/.test(body)) body = replaceIDs(body);

  const w = doc.w || 24;
  const h = doc.h || 24;
  let width;
  let height;
  if (inline) {
    width = '1em';
    height = '1em';
  } else if (size) {
    const ratio = w / h;
    width = ratio >= 1 ? size : Math.round(size * ratio);
    height = ratio >= 1 ? Math.round(size / ratio) : size;
  } else {
    width = w;
    height = h;
  }

  const mono = doc.style !== 'color';
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${doc.viewBox || `0 0 ${w} ${h}`}" width="${width}" height="${height}"` +
    `${mono ? ' fill="currentColor"' : ''}>${body}</svg>`;

  if (strokeWidth) svg = svg.replace(/stroke-width="[\d.]+"/g, `stroke-width="${strokeWidth}"`);
  if (color && mono) svg = svg.replace(/currentColor/g, color);
  return svg;
}

export function toDataUri(svg) {
  return `data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22')}`;
}
