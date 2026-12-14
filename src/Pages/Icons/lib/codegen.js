// Turns one icon's SVG into every format the drawer offers (SVG, CSS, Vue, Svelte, React, Solid, Astro, PNG, data, unicode).
export const parseSvg = (svg = '') => {
  const vb = /viewBox="([^"]+)"/.exec(svg)?.[1] || '0 0 24 24';
  const [x, y, w, h] = vb.split(/\s+/).map(Number);
  const body = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  return { viewBox: vb, left: x || 0, top: y || 0, width: w || 24, height: h || 24, body, mono: /currentColor|fill="currentColor"/.test(svg) };
};

export const prettify = (s) => {
  let depth = 0;
  return s.replace(/></g, '>\n<').split('\n').map((line) => {
    if (/^<\//.test(line)) depth = Math.max(0, depth - 1);
    const out = '  '.repeat(depth) + line;
    if (/^<[^/!][^>]*[^/]>$/.test(line) && !/^<(path|circle|rect|line|polyline|polygon|ellipse|stop|use)\b/.test(line)) depth += 1;
    return out;
  }).join('\n');
};

/** apply the drawer's SVG options: size unit, empty rect, comment */
export function svgOut(svg, { unit = 'em', size = 1, px = 32, pretty = true, rect = false, comment = false, name = '' }) {
  let s = svg;
  const dim = unit === 'em' ? `${size}em` : unit === 'px' ? `${px}` : null;
  s = s.replace(/\s(width|height)="[^"]*"/g, '');
  if (dim) s = s.replace('<svg', `<svg width="${dim}" height="${dim}"`);
  if (rect) {
    const p = parseSvg(s);
    s = s.replace(/(<svg[^>]*>)/, `$1<path d="M${p.left} ${p.top}h${p.width}v${p.height}H${p.left}z" fill="none"/>`);
  }
  if (!/xmlns=/.test(s)) s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  if (comment && name) s = `<!-- ${name} -->\n${s}`;
  return pretty ? prettify(s) : s;
}

const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
export function toJsx(svg, props = '{...props}') {
  return svg
    .replace(/\sxmlns:xlink=/g, ' xmlnsXlink=').replace(/\sxlink:href=/g, ' xlinkHref=')
    .replace(/\s(class)=/g, ' className=')
    .replace(/\s([a-z]+(?:-[a-z]+)+)=/g, (_, k) => ` ${camel(k)}=`)
    .replace(/<svg([^>]*)>/, `<svg$1 ${props}>`);
}

export const toDataUri = (svg) => `data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22')}`;

export function cssRule(svg, cls, mono) {
  const uri = toDataUri(svg.replace(/\s(width|height)="[^"]*"/g, ''));
  if (!mono) return `.${cls} {\n  display: inline-block;\n  width: 1em;\n  height: 1em;\n  background: url("${uri}") center / 100% 100% no-repeat;\n}`;
  return `.${cls} {\n  display: inline-block;\n  width: 1em;\n  height: 1em;\n  background-color: currentColor; /* follows text colour */\n  -webkit-mask: url("${uri}") center / 100% 100% no-repeat;\n  mask: url("${uri}") center / 100% 100% no-repeat;\n}`;
}

export function components(svgIn, name) {
  const flat = svgIn.replace(/<!--[\s\S]*?-->\s*/g, '').replace(/>\s+</g, '><').trim();
  const svgClean = prettify(flat);
  const pas = name.replace(/(^|[^a-z0-9]+)([a-z0-9])/gi, (_, __, c) => c.toUpperCase());
  const reactSvg = prettify(toJsx(flat));
  const ind = (t, n) => t.split('\n').map((l) => ' '.repeat(n) + l).join('\n');
  return {
    vue: `<!-- ${pas}.vue -->\n<template>\n${ind(svgClean, 2)}\n</template>`,
    svelte: `<!-- ${pas}.svelte -->\n${svgClean.replace('<svg', '<svg {...$$props}')}`,
    react: `// ${pas}.jsx\nexport default function ${pas}(props) {\n  return (\n${ind(reactSvg, 4)}\n  );\n}`,
    solid: `// ${pas}.jsx  (Solid)\nexport default function ${pas}(props) {\n  return (\n${ind(svgClean.replace('<svg', '<svg {...props}'), 4)}\n  );\n}`,
    astro: `---\n// ${pas}.astro\n---\n${svgClean.replace('<svg', '<svg {...Astro.props}')}`,
  };
}

/** unicode helpers for emoji icons: cp like "1F60A" or "1F468-200D-1F4BB" / "1F468 200D 1F4BB" */
export function unicodeInfo(cp) {
  if (!cp) return null;
  const pts = String(cp).split(/[-\s]+/).filter(Boolean).map((h) => parseInt(h, 16)).filter((n) => Number.isFinite(n) && n > 0 && n <= 0x10ffff);
  if (!pts.length) return null;
  return {
    char: String.fromCodePoint(...pts),
    hex: pts.map((n) => `&#x${n.toString(16).toUpperCase()};`).join(''),
    dec: pts.map((n) => `&#${n};`).join(''),
    css: pts.map((n) => `\\${n.toString(16).toUpperCase()}`).join(''),
    js: pts.map((n) => `\\u{${n.toString(16).toUpperCase()}}`).join(''),
    u: pts.map((n) => `U+${n.toString(16).toUpperCase().padStart(4, '0')}`).join(' '),
  };
}

export const ANIMS = ['', 'spin', 'pulse', 'bounce', 'shake', 'beat', 'fade', 'float', 'wiggle', 'tada', 'swing'];

/** bake rotate / flip into the svg (wraps the body in a <g transform>) so every output format keeps it */
export function transformSvg(svg, { rotate = 0, flipH = false, flipV = false } = {}) {
  if (!rotate && !flipH && !flipV) return svg;
  const { left, top, width, height } = parseSvg(svg);
  const cx = left + width / 2; const cy = top + height / 2;
  const t = [];
  if (flipH) t.push(`translate(${left * 2 + width} 0) scale(-1 1)`);
  if (flipV) t.push(`translate(0 ${top * 2 + height}) scale(1 -1)`);
  if (rotate) t.push(`rotate(${rotate} ${cx} ${cy})`);
  return svg.replace(/(<svg[^>]*>)([\s\S]*)(<\/svg>)/, `$1<g transform="${t.join(' ')}">$2</g>$3`);
}

/** render the (customised) svg to a PNG blob in the browser: no server round trip, all options respected */
export function svgToPng(svg, px = 256, bg = '') {
  return new Promise((resolve, reject) => {
    const { width, height } = parseSvg(svg);
    const ratio = width / height;
    const w = ratio >= 1 ? px : Math.round(px * ratio);
    const h = ratio >= 1 ? Math.round(px / ratio) : px;
    const src = svg.replace(/\s(width|height)="[^"]*"/g, '').replace('<svg', `<svg width="${w}" height="${h}"`).replace(/currentColor/g, '#000000');
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0, w, h);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('png failed'))), 'image/png');
    };
    img.onerror = () => reject(new Error('png failed'));
    img.src = toDataUri(src);
  });
}
