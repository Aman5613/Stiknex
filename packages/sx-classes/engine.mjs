// sx-classes engine: a just-in-time utility-CSS generator. Plain class names (flex, p-4, bg-teal-500, md:hover:w-1/2, w-[13px]) - no prefix.
// Pure ES module with no dependencies: the same file runs in the browser (CDN runtime), in Node (Vite plugin, API) and in tests.
//
//   table()                      Map<baseClass, declarations> - every generated utility (~170k)
//   generate(classes, opts)      -> CSS string for exactly those class names (variants, !important, arbitrary values, /opacity)
//   parse(cls)                   -> { variants, important, base } | null
//   variants()                   -> list of variant names
//   stats()                      -> { base, variants, total }
export const VERSION = '1.0.0';

// ---------------------------------------------------------------- colour (OKLCH -> sRGB hex, so output works in every browser)
const clamp01 = (x) => Math.min(1, Math.max(0, x));
function oklchToRgb(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180; const a = C * Math.cos(h); const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b; const m_ = L - 0.1055613458 * a - 0.0638541728 * b; const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3; const m = m_ ** 3; const s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s; const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s; const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return [r, g, bl];
}
const inGamut = ([r, g, b]) => [r, g, b].every((v) => v >= -0.0005 && v <= 1.0005);
const enc = (v) => { v = clamp01(v); return Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255); };
function toRgb(L, C, h) { let c = C; let rgb = oklchToRgb(L, c, h); for (let i = 0; i < 24 && !inGamut(rgb); i++) { c *= 0.93; rgb = oklchToRgb(L, c, h); } return rgb.map(enc); }
const hex2 = (n) => n.toString(16).padStart(2, '0');

export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const SHADE_L = [0.98, 0.95, 0.9, 0.83, 0.74, 0.65, 0.56, 0.48, 0.4, 0.33, 0.24];
const SHADE_C = [0.08, 0.16, 0.32, 0.55, 0.8, 1, 1, 0.9, 0.75, 0.6, 0.45];
// [name, hue, peak chroma]
export const PALETTES = [['slate', 255, 0.04], ['gray', 265, 0.025], ['zinc', 286, 0.012], ['neutral', 0, 0], ['stone', 60, 0.012], ['red', 25, 0.22], ['orange', 50, 0.19], ['amber', 80, 0.17], ['yellow', 100, 0.17], ['lime', 125, 0.2], ['green', 150, 0.2], ['emerald', 162, 0.17], ['teal', 187, 0.12], ['cyan', 205, 0.12], ['sky', 235, 0.14], ['blue', 260, 0.2], ['indigo', 275, 0.2], ['violet', 295, 0.22], ['purple', 312, 0.22], ['fuchsia', 332, 0.25], ['pink', 355, 0.22], ['rose', 12, 0.22]];
const COLOR = new Map(); // 'teal-500' -> [r,g,b]
for (const [name, hue, chroma] of PALETTES) SHADES.forEach((s, i) => COLOR.set(`${name}-${s}`, toRgb(SHADE_L[i], chroma * SHADE_C[i], hue)));
const NAMED = { black: [0, 0, 0], white: [255, 255, 255] };
const KEYWORD_COLORS = { transparent: 'transparent', current: 'currentColor', inherit: 'inherit' };
const colorNames = () => [...COLOR.keys(), ...Object.keys(NAMED), ...Object.keys(KEYWORD_COLORS)];
const rgbHex = ([r, g, b]) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;
const colorValue = (name, alpha) => {
  if (KEYWORD_COLORS[name]) return KEYWORD_COLORS[name];
  const rgb = COLOR.get(name) || NAMED[name]; if (!rgb) return null;
  return alpha == null || alpha === 100 ? rgbHex(rgb) : `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${+(alpha / 100).toFixed(3)})`;
};

// ---------------------------------------------------------------- tables
const T = new Map(); // base class -> declarations (insertion order = cascade order)
let built = false;
const add = (n, d) => { if (!T.has(n)) T.set(n, d); };
const ARB = new Map(); // prefix -> { props:[...], kind:'len'|'color'|'any'|'num' }
const arb = (prefix, props, kind = 'len') => { if (!ARB.has(prefix)) ARB.set(prefix, { props: [].concat(props), kind }); };
const dec = (props, v) => [].concat(props).map((p) => `${p}:${v}`).join(';');
const rem = (n) => (n === 0 ? '0px' : `${+(n / 4).toFixed(4)}rem`);

const SPACE = []; // [label, css value]
SPACE.push(['0', '0px'], ['px', '1px']);
for (let n = 0.5; n <= 20; n += 0.5) SPACE.push([String(n), rem(n)]);
for (let n = 21; n <= 400; n++) if (n <= 96 ? true : n % 2 === 0 || n <= 128 ? true : n % 4 === 0) SPACE.push([String(n), rem(n)]);
const FRACTIONS = []; for (const d of [2, 3, 4, 5, 6, 12]) for (let n = 1; n < d; n++) FRACTIONS.push([`${n}/${d}`, `${+((n / d) * 100).toFixed(6)}%`]);
FRACTIONS.push(['full', '100%']);
const SIZE_WORDS = [['auto', 'auto'], ['screen', '100vw'], ['svw', '100svw'], ['lvw', '100lvw'], ['dvw', '100dvw'], ['min', 'min-content'], ['max', 'max-content'], ['fit', 'fit-content']];
const HEIGHT_WORDS = [['auto', 'auto'], ['screen', '100vh'], ['svh', '100svh'], ['lvh', '100lvh'], ['dvh', '100dvh'], ['min', 'min-content'], ['max', 'max-content'], ['fit', 'fit-content']];
const NEG = (v) => (v === '0px' ? null : v.startsWith('-') ? v.slice(1) : `-${v}`);

function spacing() {
  const sides = { '': ['', ''], x: ['-left', '-right'], y: ['-top', '-bottom'], t: ['-top'], r: ['-right'], b: ['-bottom'], l: ['-left'], s: ['-inline-start'], e: ['-inline-end'] };
  const fam = (prefix, cssBase, neg) => {
    for (const [k, parts] of Object.entries(sides)) {
      const props = k === '' ? [cssBase] : parts.map((p) => (p.startsWith('-inline') ? `${cssBase}${p}` : `${cssBase}${p}`));
      for (const [l, v] of SPACE) { add(`${prefix}${k}-${l}`, dec(props, v)); if (neg) { const nv = NEG(v); if (nv) add(`-${prefix}${k}-${l}`, dec(props, nv)); } }
      arb(`${prefix}${k}`, props);
    }
  };
  fam('p', 'padding', false); fam('m', 'margin', true);
  for (const [k, v] of [['auto', 'auto']]) { for (const key of Object.keys(sides)) add(`m${key}-${k}`, dec(key === '' ? ['margin'] : sides[key].map((p) => `margin${p}`), v)); }
  for (const [pre, prop] of [['gap', 'gap'], ['gap-x', 'column-gap'], ['gap-y', 'row-gap']]) { for (const [l, v] of SPACE) add(`${pre}-${l}`, `${prop}:${v}`); arb(pre, prop); }
  for (const [l, v] of SPACE) { add(`space-x-${l}`, `margin-left:${v}`); add(`space-y-${l}`, `margin-top:${v}`); }
  // inset family (+fractions, auto, negatives)
  for (const [pre, props] of [['inset', ['inset']], ['inset-x', ['left', 'right']], ['inset-y', ['top', 'bottom']], ['top', ['top']], ['right', ['right']], ['bottom', ['bottom']], ['left', ['left']], ['start', ['inset-inline-start']], ['end', ['inset-inline-end']]]) {
    for (const [l, v] of [...SPACE, ...FRACTIONS, ['auto', 'auto']]) { add(`${pre}-${l}`, dec(props, v)); const nv = NEG(v); if (nv && v !== 'auto') add(`-${pre}-${l}`, dec(props, nv)); }
    arb(pre, props);
  }
  // sizing
  for (const [pre, prop, words] of [['w', 'width', SIZE_WORDS], ['h', 'height', HEIGHT_WORDS], ['min-w', 'min-width', SIZE_WORDS], ['min-h', 'min-height', HEIGHT_WORDS], ['max-w', 'max-width', [...SIZE_WORDS, ['none', 'none']]], ['max-h', 'max-height', [...HEIGHT_WORDS, ['none', 'none']]]]) {
    for (const [l, v] of [...SPACE, ...FRACTIONS, ...words]) add(`${pre}-${l}`, `${prop}:${v}`);
    arb(pre, prop);
  }
  for (const [l, v] of [...SPACE, ...FRACTIONS, ['auto', 'auto'], ['min', 'min-content'], ['max', 'max-content'], ['fit', 'fit-content']]) add(`size-${l}`, `width:${v};height:${v}`);
  arb('size', ['width', 'height']);
  for (const [k, v] of [['xs', 20], ['sm', 24], ['md', 28], ['lg', 32], ['xl', 36], ['2xl', 42], ['3xl', 48], ['4xl', 56], ['5xl', 64], ['6xl', 72], ['7xl', 80]]) add(`max-w-${k}`, `max-width:${v / 1}rem`);
  for (const [k, v] of [['prose', '65ch'], ['screen-sm', '640px'], ['screen-md', '768px'], ['screen-lg', '1024px'], ['screen-xl', '1280px'], ['screen-2xl', '1536px']]) add(`max-w-${k}`, `max-width:${v}`);
  for (const [l, v] of [...SPACE, ...FRACTIONS, ['auto', 'auto'], ['full', '100%']]) add(`basis-${l}`, `flex-basis:${v}`);
  arb('basis', 'flex-basis');
  for (const [pre, prop] of [['scroll-m', 'scroll-margin'], ['scroll-p', 'scroll-padding']]) for (const [l, v] of SPACE) add(`${pre}-${l}`, `${prop}:${v}`);
  for (const [l, v] of SPACE) { add(`translate-x-${l}`, `--sx-tx:${v};transform:${TRANSFORM}`); add(`translate-y-${l}`, `--sx-ty:${v};transform:${TRANSFORM}`); const nv = NEG(v); if (nv) { add(`-translate-x-${l}`, `--sx-tx:${nv};transform:${TRANSFORM}`); add(`-translate-y-${l}`, `--sx-ty:${nv};transform:${TRANSFORM}`); } }
  for (const [l, v] of FRACTIONS) { add(`translate-x-${l}`, `--sx-tx:${v};transform:${TRANSFORM}`); add(`translate-y-${l}`, `--sx-ty:${v};transform:${TRANSFORM}`); add(`-translate-x-${l}`, `--sx-tx:-${v};transform:${TRANSFORM}`); add(`-translate-y-${l}`, `--sx-ty:-${v};transform:${TRANSFORM}`); }
  for (const [l, v] of SPACE) add(`indent-${l}`, `text-indent:${v}`);
}
const TRANSFORM = 'translate(var(--sx-tx,0),var(--sx-ty,0)) rotate(var(--sx-rot,0)) skewX(var(--sx-skx,0)) skewY(var(--sx-sky,0)) scaleX(var(--sx-sx,1)) scaleY(var(--sx-sy,1))';

function colors() {
  const fams = [
    ['bg', ['background-color']], ['text', ['color']], ['border', ['border-color']], ['border-x', ['border-left-color', 'border-right-color']], ['border-y', ['border-top-color', 'border-bottom-color']],
    ['border-t', ['border-top-color']], ['border-r', ['border-right-color']], ['border-b', ['border-bottom-color']], ['border-l', ['border-left-color']], ['border-s', ['border-inline-start-color']], ['border-e', ['border-inline-end-color']],
    ['ring', ['--sx-ring-color']], ['ring-offset', ['--sx-ring-offset-color']], ['outline', ['outline-color']], ['decoration', ['text-decoration-color']], ['accent', ['accent-color']], ['caret', ['caret-color']],
    ['fill', ['fill']], ['stroke', ['stroke']], ['shadow', ['--sx-shadow-color']], ['divide', ['border-color']], ['placeholder', ['color']],
  ];
  const names = colorNames();
  const alphas = [null]; for (let a = 0; a <= 100; a += 5) alphas.push(a);
  for (const [pre, props] of fams) {
    for (const n of names) for (const a of alphas) {
      if (a != null && KEYWORD_COLORS[n]) continue;
      const v = colorValue(n, a); if (!v) continue;
      add(`${pre}-${n}${a == null ? '' : `/${a}`}`, dec(props, v));
    }
    arb(pre, props, 'color');
  }
  // gradient stops: from-*, via-*, to-*  (+ positions)
  for (const n of names) for (const a of alphas) {
    if (a != null && KEYWORD_COLORS[n]) continue; const v = colorValue(n, a); const s = a == null ? '' : `/${a}`;
    add(`from-${n}${s}`, `--sx-from:${v};--sx-stops:var(--sx-from,transparent),var(--sx-to,transparent)`);
    add(`via-${n}${s}`, `--sx-via:${v};--sx-stops:var(--sx-from,transparent),var(--sx-via),var(--sx-to,transparent)`);
    add(`to-${n}${s}`, `--sx-to:${v}`);
  }
  for (const [d, v] of [['t', 'top'], ['tr', 'top right'], ['r', 'right'], ['br', 'bottom right'], ['b', 'bottom'], ['bl', 'bottom left'], ['l', 'left'], ['tl', 'top left']]) add(`bg-gradient-to-${d}`, `background-image:linear-gradient(to ${v},var(--sx-stops,transparent,transparent))`);
  for (let a = 0; a < 360; a += 5) add(`bg-linear-${a}`, `background-image:linear-gradient(${a}deg,var(--sx-stops,transparent,transparent))`);
  add('bg-radial', 'background-image:radial-gradient(var(--sx-stops,transparent,transparent))'); add('bg-conic', 'background-image:conic-gradient(var(--sx-stops,transparent,transparent))');
  for (let p = 0; p <= 100; p += 5) { add(`from-${p}%`, `--sx-from-pos:${p}%`); add(`via-${p}%`, `--sx-via-pos:${p}%`); add(`to-${p}%`, `--sx-to-pos:${p}%`); }
  // shadows that use the colour var
  add('shadow-sm', 'box-shadow:0 1px 2px 0 var(--sx-shadow-color,rgb(0 0 0 / .05))'); add('shadow', 'box-shadow:0 1px 3px 0 var(--sx-shadow-color,rgb(0 0 0 / .1)),0 1px 2px -1px var(--sx-shadow-color,rgb(0 0 0 / .1))');
  add('shadow-md', 'box-shadow:0 4px 6px -1px var(--sx-shadow-color,rgb(0 0 0 / .1)),0 2px 4px -2px var(--sx-shadow-color,rgb(0 0 0 / .1))'); add('shadow-lg', 'box-shadow:0 10px 15px -3px var(--sx-shadow-color,rgb(0 0 0 / .1)),0 4px 6px -4px var(--sx-shadow-color,rgb(0 0 0 / .1))');
  add('shadow-xl', 'box-shadow:0 20px 25px -5px var(--sx-shadow-color,rgb(0 0 0 / .1)),0 8px 10px -6px var(--sx-shadow-color,rgb(0 0 0 / .1))'); add('shadow-2xl', 'box-shadow:0 25px 50px -12px var(--sx-shadow-color,rgb(0 0 0 / .25))');
  add('shadow-inner', 'box-shadow:inset 0 2px 4px 0 var(--sx-shadow-color,rgb(0 0 0 / .05))'); add('shadow-none', 'box-shadow:none');
  for (const [l, w] of [['', 3], ['0', 0], ['1', 1], ['2', 2], ['4', 4], ['8', 8]]) add(l ? `ring-${l}` : 'ring', `box-shadow:0 0 0 ${w}px var(--sx-ring-color,rgb(59 130 246 / .5))`);
  add('ring-inset', '--sx-ring-inset:inset');
  add('divide-x', 'border-left-width:1px'); add('divide-y', 'border-top-width:1px');
}

const rangeInt = (a, b, s = 1) => { const o = []; for (let i = a; i <= b; i += s) o.push(i); return o; };
function others() {
  // display / position / simple keywords
  const kw = (prop, vals, pre = '') => vals.forEach((v) => add(`${pre}${v}`, `${prop}:${v}`));
  for (const v of ['block', 'inline-block', 'inline', 'flex', 'inline-flex', 'grid', 'inline-grid', 'table', 'inline-table', 'table-cell', 'table-row', 'flow-root', 'contents', 'list-item']) add(v, `display:${v}`);
  add('hidden', 'display:none'); add('sr-only', 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border-width:0'); add('not-sr-only', 'position:static;width:auto;height:auto;padding:0;margin:0;overflow:visible;clip:auto;white-space:normal');
  kw('position', ['static', 'fixed', 'absolute', 'relative', 'sticky']); add('visible', 'visibility:visible'); add('invisible', 'visibility:hidden'); add('collapse', 'visibility:collapse');
  for (const v of ['auto', 'hidden', 'visible', 'scroll', 'clip']) { add(`overflow-${v}`, `overflow:${v}`); add(`overflow-x-${v}`, `overflow-x:${v}`); add(`overflow-y-${v}`, `overflow-y:${v}`); }
  for (const v of rangeInt(0, 100)) add(`z-${v}`, `z-index:${v}`); add('z-auto', 'z-index:auto'); arb('z', 'z-index', 'num');
  for (const v of rangeInt(1, 50)) add(`-z-${v}`, `z-index:-${v}`);
  // flex & grid
  for (const [k, v] of [['row', 'row'], ['row-reverse', 'row-reverse'], ['col', 'column'], ['col-reverse', 'column-reverse']]) add(`flex-${k}`, `flex-direction:${v}`);
  for (const [k, v] of [['wrap', 'wrap'], ['wrap-reverse', 'wrap-reverse'], ['nowrap', 'nowrap']]) add(`flex-${k}`, `flex-wrap:${v}`);
  add('flex-1', 'flex:1 1 0%'); add('flex-auto', 'flex:1 1 auto'); add('flex-initial', 'flex:0 1 auto'); add('flex-none', 'flex:none');
  for (const v of rangeInt(0, 12)) { add(`grow-${v}`, `flex-grow:${v}`); add(`shrink-${v}`, `flex-shrink:${v}`); }
  add('grow', 'flex-grow:1'); add('shrink', 'flex-shrink:1');
  for (const [pre, prop] of [['justify', 'justify-content'], ['content', 'align-content']]) for (const [k, v] of [['start', 'flex-start'], ['center', 'center'], ['end', 'flex-end'], ['between', 'space-between'], ['around', 'space-around'], ['evenly', 'space-evenly'], ['stretch', 'stretch'], ['normal', 'normal']]) add(`${pre}-${k}`, `${prop}:${v}`);
  for (const [pre, prop] of [['items', 'align-items'], ['self', 'align-self'], ['justify-items', 'justify-items'], ['justify-self', 'justify-self'], ['place-items', 'place-items'], ['place-content', 'place-content'], ['place-self', 'place-self']]) for (const [k, v] of [['start', 'flex-start'], ['center', 'center'], ['end', 'flex-end'], ['stretch', 'stretch'], ['baseline', 'baseline'], ['auto', 'auto']]) add(`${pre}-${k}`, `${prop}:${v}`);
  for (const n of rangeInt(1, 24)) { add(`grid-cols-${n}`, `grid-template-columns:repeat(${n},minmax(0,1fr))`); add(`grid-rows-${n}`, `grid-template-rows:repeat(${n},minmax(0,1fr))`); add(`col-span-${n}`, `grid-column:span ${n} / span ${n}`); add(`row-span-${n}`, `grid-row:span ${n} / span ${n}`); add(`col-start-${n}`, `grid-column-start:${n}`); add(`col-end-${n}`, `grid-column-end:${n}`); add(`row-start-${n}`, `grid-row-start:${n}`); add(`row-end-${n}`, `grid-row-end:${n}`); add(`columns-${n}`, `columns:${n}`); }
  add('grid-cols-none', 'grid-template-columns:none'); add('col-span-full', 'grid-column:1 / -1'); add('row-span-full', 'grid-row:1 / -1'); add('col-auto', 'grid-column:auto');
  for (const [k, v] of [['row', 'row'], ['col', 'column'], ['dense', 'dense'], ['row-dense', 'row dense'], ['col-dense', 'column dense']]) add(`grid-flow-${k}`, `grid-auto-flow:${v}`);
  for (const v of rangeInt(-12, 12)) add(v < 0 ? `-order-${-v}` : `order-${v}`, `order:${v}`); add('order-first', 'order:-9999'); add('order-last', 'order:9999'); add('order-none', 'order:0');
  arb('grid-cols', 'grid-template-columns', 'any'); arb('grid-rows', 'grid-template-rows', 'any');
  // typography
  const sizes = [['xs', 0.75, 1], ['sm', 0.875, 1.25], ['base', 1, 1.5], ['lg', 1.125, 1.75], ['xl', 1.25, 1.75], ['2xl', 1.5, 2], ['3xl', 1.875, 2.25], ['4xl', 2.25, 2.5], ['5xl', 3, 1], ['6xl', 3.75, 1], ['7xl', 4.5, 1], ['8xl', 6, 1], ['9xl', 8, 1]];
  for (const [k, s, l] of sizes) add(`text-${k}`, `font-size:${s}rem;line-height:${l}${l <= 1 ? '' : 'rem'}`);
  for (const px of rangeInt(8, 120)) add(`text-${px}px`, `font-size:${px}px`);
  for (const w of rangeInt(100, 900, 100)) add(`font-${w}`, `font-weight:${w}`);
  for (const [k, w] of [['thin', 100], ['extralight', 200], ['light', 300], ['normal', 400], ['medium', 500], ['semibold', 600], ['bold', 700], ['extrabold', 800], ['black', 900]]) add(`font-${k}`, `font-weight:${w}`);
  add('font-sans', 'font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif'); add('font-serif', 'font-family:ui-serif,Georgia,Cambria,"Times New Roman",serif'); add('font-mono', 'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace');
  add('italic', 'font-style:italic'); add('not-italic', 'font-style:normal');
  for (const v of ['left', 'center', 'right', 'justify', 'start', 'end']) add(`text-${v}`, `text-align:${v}`);
  for (const v of ['underline', 'overline', 'line-through']) add(v, `text-decoration-line:${v}`); add('no-underline', 'text-decoration-line:none');
  for (const [k, v] of [['solid', 'solid'], ['double', 'double'], ['dotted', 'dotted'], ['dashed', 'dashed'], ['wavy', 'wavy']]) add(`decoration-${k}`, `text-decoration-style:${v}`);
  for (const v of ['uppercase', 'lowercase', 'capitalize']) add(v, `text-transform:${v}`); add('normal-case', 'text-transform:none');
  add('truncate', 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap'); add('text-ellipsis', 'text-overflow:ellipsis'); add('text-clip', 'text-overflow:clip');
  for (const [k, v] of [['normal', 'normal'], ['nowrap', 'nowrap'], ['pre', 'pre'], ['pre-line', 'pre-line'], ['pre-wrap', 'pre-wrap'], ['break-spaces', 'break-spaces']]) add(`whitespace-${k}`, `white-space:${v}`);
  add('break-normal', 'overflow-wrap:normal;word-break:normal'); add('break-words', 'overflow-wrap:break-word'); add('break-all', 'word-break:break-all'); add('text-balance', 'text-wrap:balance'); add('text-pretty', 'text-wrap:pretty');
  for (const n of rangeInt(1, 12)) add(`line-clamp-${n}`, `overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${n}`);
  for (const n of rangeInt(3, 10)) add(`leading-${n}`, `line-height:${rem(n)}`); for (const [k, v] of [['none', 1], ['tight', 1.25], ['snug', 1.375], ['normal', 1.5], ['relaxed', 1.625], ['loose', 2]]) add(`leading-${k}`, `line-height:${v}`);
  for (const [k, v] of [['tighter', '-0.05em'], ['tight', '-0.025em'], ['normal', '0em'], ['wide', '0.025em'], ['wider', '0.05em'], ['widest', '0.1em']]) add(`tracking-${k}`, `letter-spacing:${v}`);
  for (const [k, v] of [['none', 'none'], ['disc', 'disc'], ['decimal', 'decimal']]) add(`list-${k}`, `list-style-type:${v}`); add('list-inside', 'list-style-position:inside'); add('list-outside', 'list-style-position:outside');
  for (const [k, v] of [['top', 'top'], ['middle', 'middle'], ['bottom', 'bottom'], ['baseline', 'baseline'], ['text-top', 'text-top'], ['text-bottom', 'text-bottom']]) add(`align-${k}`, `vertical-align:${v}`);
  add('antialiased', '-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale'); add('subpixel-antialiased', '-webkit-font-smoothing:auto');
  add('tabular-nums', 'font-variant-numeric:tabular-nums'); add('ordinal', 'font-variant-numeric:ordinal');
  // borders / radius / outline
  for (const [k, v] of [['', 1], ['0', 0], ['2', 2], ['4', 4], ['8', 8]]) { const s = k ? `-${k}` : ''; add(`border${s}`, `border-width:${v}px`); for (const [d, p] of [['x', ['left', 'right']], ['y', ['top', 'bottom']], ['t', ['top']], ['r', ['right']], ['b', ['bottom']], ['l', ['left']], ['s', ['inline-start']], ['e', ['inline-end']]]) add(`border-${d}${s}`, p.map((q) => `border-${q}-width:${v}px`).join(';')); }
  for (const v of rangeInt(0, 16)) add(`border-w-${v}`, `border-width:${v}px`); arb('border-w', 'border-width');
  for (const v of ['solid', 'dashed', 'dotted', 'double', 'hidden', 'none']) add(`border-${v}`, `border-style:${v}`);
  const R = [['none', '0px'], ['xs', '0.125rem'], ['sm', '0.25rem'], ['', '0.375rem'], ['md', '0.5rem'], ['lg', '0.75rem'], ['xl', '1rem'], ['2xl', '1.5rem'], ['3xl', '2rem'], ['full', '9999px']];
  const corners = { '': ['border-radius'], t: ['border-top-left-radius', 'border-top-right-radius'], r: ['border-top-right-radius', 'border-bottom-right-radius'], b: ['border-bottom-right-radius', 'border-bottom-left-radius'], l: ['border-top-left-radius', 'border-bottom-left-radius'], tl: ['border-top-left-radius'], tr: ['border-top-right-radius'], br: ['border-bottom-right-radius'], bl: ['border-bottom-left-radius'], ss: ['border-start-start-radius'], se: ['border-start-end-radius'], ee: ['border-end-end-radius'], es: ['border-end-start-radius'] };
  for (const [c, props] of Object.entries(corners)) { for (const [k, v] of R) add(`rounded${c ? `-${c}` : ''}${k ? `-${k}` : ''}`, dec(props, v)); for (const v of rangeInt(0, 64)) add(`rounded${c ? `-${c}` : ''}-${v}px`, dec(props, `${v}px`)); arb(`rounded${c ? `-${c}` : ''}`, props); }
  for (const v of [0, 1, 2, 4, 8]) { add(`outline-${v}`, `outline-width:${v}px`); add(`outline-offset-${v}`, `outline-offset:${v}px`); add(`ring-offset-${v}`, `--sx-ring-offset-width:${v}px`); }
  for (const v of ['solid', 'dashed', 'dotted', 'double']) add(`outline-${v}`, `outline-style:${v}`); add('outline', 'outline-style:solid'); add('outline-none', 'outline:2px solid transparent;outline-offset:2px');
  // effects / filters / transforms / transitions
  for (const v of rangeInt(0, 100)) { add(`opacity-${v}`, `opacity:${v / 100}`); add(`bg-opacity-${v}`, `--sx-bg-opacity:${v / 100}`); }
  arb('opacity', 'opacity', 'num');
  for (const [pre, fn, unit, vals] of [['blur', 'blur', 'px', rangeInt(0, 64)], ['brightness', 'brightness', '%', rangeInt(0, 200, 5)], ['contrast', 'contrast', '%', rangeInt(0, 200, 5)], ['saturate', 'saturate', '%', rangeInt(0, 200, 5)], ['grayscale', 'grayscale', '%', rangeInt(0, 100, 5)], ['sepia', 'sepia', '%', rangeInt(0, 100, 5)], ['invert', 'invert', '%', rangeInt(0, 100, 5)], ['hue-rotate', 'hue-rotate', 'deg', rangeInt(0, 360, 15)]]) for (const v of vals) { add(`${pre}-${v}`, `filter:${fn}(${v}${unit})`); add(`backdrop-${pre}-${v}`, `-webkit-backdrop-filter:${fn}(${v}${unit});backdrop-filter:${fn}(${v}${unit})`); }
  add('blur', 'filter:blur(8px)'); add('grayscale', 'filter:grayscale(100%)'); add('invert', 'filter:invert(100%)'); add('sepia', 'filter:sepia(100%)'); add('backdrop-blur', '-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)');
  for (const v of rangeInt(-180, 180)) { if (v === 0) continue; add(v < 0 ? `-rotate-${-v}` : `rotate-${v}`, `--sx-rot:${v}deg;transform:${TRANSFORM}`); }
  for (const v of rangeInt(-90, 90)) { if (v === 0) continue; add(v < 0 ? `-skew-x-${-v}` : `skew-x-${v}`, `--sx-skx:${v}deg;transform:${TRANSFORM}`); add(v < 0 ? `-skew-y-${-v}` : `skew-y-${v}`, `--sx-sky:${v}deg;transform:${TRANSFORM}`); }
  for (const v of rangeInt(0, 200, 1)) { add(`scale-${v}`, `--sx-sx:${v / 100};--sx-sy:${v / 100};transform:${TRANSFORM}`); add(`scale-x-${v}`, `--sx-sx:${v / 100};transform:${TRANSFORM}`); add(`scale-y-${v}`, `--sx-sy:${v / 100};transform:${TRANSFORM}`); }
  add('transform-gpu', 'transform:translate3d(var(--sx-tx,0),var(--sx-ty,0),0)'); add('transform-none', 'transform:none');
  for (const v of rangeInt(0, 2000, 25)) { add(`duration-${v}`, `transition-duration:${v}ms`); add(`delay-${v}`, `transition-delay:${v}ms`); add(`animate-duration-${v}`, `animation-duration:${v}ms`); }
  add('transition', 'transition-property:color,background-color,border-color,text-decoration-color,fill,stroke,opacity,box-shadow,transform,filter;transition-timing-function:cubic-bezier(.4,0,.2,1);transition-duration:150ms'); add('transition-none', 'transition-property:none'); add('transition-all', 'transition-property:all;transition-timing-function:cubic-bezier(.4,0,.2,1);transition-duration:150ms');
  add('transition-colors', 'transition-property:color,background-color,border-color,fill,stroke;transition-timing-function:cubic-bezier(.4,0,.2,1);transition-duration:150ms'); add('transition-opacity', 'transition-property:opacity;transition-timing-function:cubic-bezier(.4,0,.2,1);transition-duration:150ms'); add('transition-transform', 'transition-property:transform;transition-timing-function:cubic-bezier(.4,0,.2,1);transition-duration:150ms');
  for (const [k, v] of [['linear', 'linear'], ['in', 'cubic-bezier(.4,0,1,1)'], ['out', 'cubic-bezier(0,0,.2,1)'], ['in-out', 'cubic-bezier(.4,0,.2,1)']]) add(`ease-${k}`, `transition-timing-function:${v}`);
  add('animate-spin', 'animation:sx-spin 1s linear infinite'); add('animate-ping', 'animation:sx-ping 1s cubic-bezier(0,0,.2,1) infinite'); add('animate-pulse', 'animation:sx-pulse 2s cubic-bezier(.4,0,.6,1) infinite'); add('animate-bounce', 'animation:sx-bounce 1s infinite'); add('animate-none', 'animation:none');
  // misc
  for (const [k, v] of [['auto', 'auto'], ['default', 'default'], ['pointer', 'pointer'], ['wait', 'wait'], ['text', 'text'], ['move', 'move'], ['help', 'help'], ['not-allowed', 'not-allowed'], ['grab', 'grab'], ['grabbing', 'grabbing'], ['crosshair', 'crosshair'], ['zoom-in', 'zoom-in'], ['zoom-out', 'zoom-out'], ['none', 'none']]) add(`cursor-${k}`, `cursor:${v}`);
  add('pointer-events-none', 'pointer-events:none'); add('pointer-events-auto', 'pointer-events:auto'); add('select-none', 'user-select:none'); add('select-text', 'user-select:text'); add('select-all', 'user-select:all'); add('select-auto', 'user-select:auto');
  add('resize', 'resize:both'); add('resize-none', 'resize:none'); add('resize-x', 'resize:horizontal'); add('resize-y', 'resize:vertical'); add('appearance-none', 'appearance:none'); add('will-change-transform', 'will-change:transform');
  for (const [k, v] of [['auto', 'auto'], ['square', '1 / 1'], ['video', '16 / 9'], ['4/3', '4 / 3'], ['3/2', '3 / 2'], ['21/9', '21 / 9'], ['3/4', '3 / 4'], ['9/16', '9 / 16']]) add(`aspect-${k}`, `aspect-ratio:${v}`);
  for (const [k, v] of [['contain', 'contain'], ['cover', 'cover'], ['fill', 'fill'], ['none', 'none'], ['scale-down', 'scale-down']]) add(`object-${k}`, `object-fit:${v}`);
  for (const [k, v] of [['center', 'center'], ['top', 'top'], ['bottom', 'bottom'], ['left', 'left'], ['right', 'right']]) { add(`object-${k}`, `object-position:${v}`); add(`bg-${k}`, `background-position:${v}`); }
  for (const [k, v] of [['cover', 'cover'], ['contain', 'contain'], ['auto', 'auto']]) add(`bg-${k}`, `background-size:${v}`);
  for (const [k, v] of [['repeat', 'repeat'], ['no-repeat', 'no-repeat'], ['repeat-x', 'repeat-x'], ['repeat-y', 'repeat-y']]) add(`bg-${k}`, `background-repeat:${v}`); add('bg-fixed', 'background-attachment:fixed'); add('bg-clip-text', '-webkit-background-clip:text;background-clip:text'); add('text-transparent', 'color:transparent');
  for (const [k, v] of [['normal', 'normal'], ['multiply', 'multiply'], ['screen', 'screen'], ['overlay', 'overlay'], ['darken', 'darken'], ['lighten', 'lighten']]) { add(`mix-blend-${k}`, `mix-blend-mode:${v}`); add(`bg-blend-${k}`, `background-blend-mode:${v}`); }
  add('box-border', 'box-sizing:border-box'); add('box-content', 'box-sizing:content-box'); add('float-left', 'float:left'); add('float-right', 'float:right'); add('float-none', 'float:none'); add('clear-both', 'clear:both'); add('isolate', 'isolation:isolate'); add('content-none', '--sx-content:none;content:none');
  add('snap-x', 'scroll-snap-type:x mandatory'); add('snap-y', 'scroll-snap-type:y mandatory'); add('snap-start', 'scroll-snap-align:start'); add('snap-center', 'scroll-snap-align:center'); add('scroll-smooth', 'scroll-behavior:smooth');
  add('touch-none', 'touch-action:none'); add('touch-pan-x', 'touch-action:pan-x'); add('touch-pan-y', 'touch-action:pan-y'); add('touch-manipulation', 'touch-action:manipulation');
  add('container', 'width:100%'); add('mx-auto', 'margin-left:auto;margin-right:auto');
}

function build() {
  if (built) return T;
  built = true;
  spacing(); colors(); others();
  return T;
}
export const table = () => build();
export const base = () => [...build().keys()];

// ---------------------------------------------------------------- variants
const BP = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 };
// each variant: [name, kind, payload]. kind: 'pseudo' (appended to selector) | 'element' (::x) | 'group' | 'peer' | 'media' | 'ancestor'
const V = [];
const vdef = (name, kind, payload) => V.push([name, kind, payload]);
for (const p of ['hover', 'focus', 'focus-within', 'focus-visible', 'active', 'visited', 'target', 'disabled', 'enabled', 'checked', 'indeterminate', 'default', 'required', 'optional', 'valid', 'invalid', 'in-range', 'out-of-range', 'placeholder-shown', 'autofill', 'read-only', 'empty', 'first-child', 'last-child', 'only-child', 'first-of-type', 'last-of-type', 'only-of-type']) vdef(p, 'pseudo', `:${p}`);
vdef('first', 'pseudo', ':first-child'); vdef('last', 'pseudo', ':last-child'); vdef('only', 'pseudo', ':only-child'); vdef('odd', 'pseudo', ':nth-child(odd)'); vdef('even', 'pseudo', ':nth-child(even)'); vdef('open', 'pseudo', '[open]');
vdef('aria-checked', 'pseudo', '[aria-checked="true"]'); vdef('aria-disabled', 'pseudo', '[aria-disabled="true"]'); vdef('aria-selected', 'pseudo', '[aria-selected="true"]'); vdef('aria-expanded', 'pseudo', '[aria-expanded="true"]'); vdef('aria-busy', 'pseudo', '[aria-busy="true"]');
for (const e of ['before', 'after', 'placeholder', 'file', 'marker', 'selection', 'first-line', 'first-letter', 'backdrop']) vdef(e, 'element', { before: '::before', after: '::after', placeholder: '::placeholder', file: '::file-selector-button', marker: '::marker', selection: '::selection', 'first-line': '::first-line', 'first-letter': '::first-letter', backdrop: '::backdrop' }[e]);
for (const s of ['hover', 'focus', 'active', 'focus-within', 'disabled']) vdef(`group-${s}`, 'group', `:${s}`);
for (const s of ['hover', 'focus', 'checked', 'disabled', 'invalid', 'placeholder-shown', 'focus-visible']) vdef(`peer-${s}`, 'peer', `:${s}`);
for (const [k, w] of Object.entries(BP)) vdef(k, 'media', `(min-width:${w}px)`);
for (const [k, w] of Object.entries(BP)) vdef(`max-${k}`, 'media', `(max-width:${w - 0.02}px)`);
vdef('dark', 'dark', null); vdef('print', 'media', 'print'); vdef('portrait', 'media', '(orientation:portrait)'); vdef('landscape', 'media', '(orientation:landscape)');
vdef('motion-safe', 'media', '(prefers-reduced-motion:no-preference)'); vdef('motion-reduce', 'media', '(prefers-reduced-motion:reduce)'); vdef('contrast-more', 'media', '(prefers-contrast:more)');
vdef('pointer-coarse', 'media', '(pointer:coarse)'); vdef('pointer-fine', 'media', '(pointer:fine)'); vdef('hover-hover', 'media', '(hover:hover)');
vdef('ltr', 'ancestor', '[dir="ltr"]'); vdef('rtl', 'ancestor', '[dir="rtl"]');
const VMAP = new Map(V.map((v) => [v[0], v]));
export const variants = () => V.map((v) => v[0]);
export const stats = () => ({ base: build().size, variants: V.length, total: build().size * (V.length + 1), colors: COLOR.size + 5 });

// ---------------------------------------------------------------- parsing
const SAFE_ARB = /^[\w\s.,%#()+\-*/:'"!?=&@^|[\]~$]*$/;
export function safeValue(v) {
  const s = String(v).trim();
  if (!s || s.length > 120 || !SAFE_ARB.test(s) || /[;{}<>\\]|\/\*|\*\/|@import|expression\s*\(|javascript:|data:text\/html|url\(\s*["']?\s*(?!https?:|\/(?!\/)|\.\/|data:image\/)/i.test(s)) return null;
  let d = 0; for (const c of s) { if (c === '(') d++; else if (c === ')' && --d < 0) return null; } if (d) return null;
  let b = 0; for (const c of s) { if (c === '[') b++; else if (c === ']' && --b < 0) return null; } if (b) return null;
  return s;
}
const splitTop = (s) => { // split by ':' that are not inside [...] or (...)
  const out = []; let depth = 0; let cur = '';
  for (const ch of s) { if (ch === '[' || ch === '(') depth++; if (ch === ']' || ch === ')') depth--; if (ch === ':' && depth === 0) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur); return out;
};
export function parse(cls) {
  const raw = String(cls);
  if (!raw || raw.length > 200) return null;
  const parts = splitTop(raw);
  let baseCls = parts.pop();
  let important = false;
  if (baseCls.startsWith('!')) { important = true; baseCls = baseCls.slice(1); }
  const vs = [];
  for (const p of parts) {
    if (VMAP.has(p)) vs.push(p);
    else if (/^(min|max)-\[[^\]]+\]$/.test(p) && safeValue(p.slice(p.indexOf('[') + 1, -1))) vs.push(p);
    else return null;
  }
  return { variants: vs, important, base: baseCls };
}

// ---------------------------------------------------------------- resolve a base class to declarations
const LEN = /^-?(\d+\.?\d*|\.\d+)(px|rem|em|%|vw|vh|vmin|vmax|ch|ex|svh|dvh|lvh|svw|dvw|lvw|cqw|cqh|fr|deg|ms|s)?$|^(calc|min|max|clamp|var)\(.+\)$|^auto$|^fit-content$|^min-content$|^max-content$/;
const COLOR_ARB = /^(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color|color-mix)\(.+\)|[a-zA-Z]+)$/;
export function resolve(baseCls) {
  const t = build();
  let d = t.get(baseCls); if (d) return d;
  // colour with any opacity:  bg-teal-500/37   bg-teal-500/[.37]
  const op = /^(.+)\/(\d{1,3}|\[[0-9.]+\])$/.exec(baseCls);
  if (op) { const alpha = op[2].startsWith('[') ? parseFloat(op[2].slice(1, -1)) * 100 : Number(op[2]); if (alpha >= 0 && alpha <= 100) { const full = t.get(op[1]); const m = /^(bg|text|border(?:-[xytrbles])?|ring|ring-offset|outline|decoration|accent|caret|fill|stroke|shadow|divide|placeholder|from|via|to)-(.+)$/.exec(op[1]); if (full && m) { const v = colorValue(m[2], alpha); if (v) { const again = t.get(`${m[1]}-${m[2]}`); return again.replace(/#[0-9a-f]{6}\b/i, v); } } } }
  // arbitrary property: [mask-type:luminance]
  let m = /^\[([a-z-]+):(.+)\]$/.exec(baseCls);
  if (m) { const v = safeValue(m[2].replace(/_/g, ' ')); return v ? `${m[1]}:${v}` : null; }
  // arbitrary value: w-[13px] bg-[#fff] text-[18px] -mt-[3px]
  m = /^(-)?([a-z][a-z-]*?)-\[(.+)\]$/.exec(baseCls);
  if (!m) return null;
  const [, neg, prefix, rawV] = m;
  let v = safeValue(rawV.replace(/_/g, ' ')); if (!v) return null;
  const def = ARB.get(prefix) || (prefix === 'text' ? { kind: 'color' } : null);
  if (prefix === 'text' && LEN.test(v)) return `font-size:${v}`;
  if (prefix === 'text' && v.startsWith('length:')) return `font-size:${v.slice(7)}`;
  if (prefix === 'border' && LEN.test(v)) return `border-width:${v}`;
  if (prefix === 'ring' && LEN.test(v)) return `box-shadow:0 0 0 ${v} var(--sx-ring-color,rgb(59 130 246 / .5))`;
  if (prefix === 'outline' && LEN.test(v)) return `outline-width:${v}`;
  if (prefix === 'bg' && /^url\(/.test(v)) return `background-image:${v}`;
  if (prefix === 'bg' && v.startsWith('image:')) return `background-image:${v.slice(6)}`;
  if (prefix === 'font') return /^\d+$/.test(v) ? `font-weight:${v}` : `font-family:${v}`;
  if (prefix === 'leading') return `line-height:${v}`; if (prefix === 'tracking') return `letter-spacing:${v}`; if (prefix === 'duration') return `transition-duration:${v}`; if (prefix === 'delay') return `transition-delay:${v}`;
  if (prefix === 'rotate') return `--sx-rot:${neg ? '-' : ''}${v};transform:${TRANSFORM}`; if (prefix === 'scale') return `--sx-sx:${v};--sx-sy:${v};transform:${TRANSFORM}`;
  if (prefix === 'translate-x') return `--sx-tx:${neg ? '-' : ''}${v};transform:${TRANSFORM}`; if (prefix === 'translate-y') return `--sx-ty:${neg ? '-' : ''}${v};transform:${TRANSFORM}`;
  if (prefix === 'aspect') return `aspect-ratio:${v}`; if (prefix === 'columns') return `columns:${v}`; if (prefix === 'line-clamp') return `overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${v}`;
  if (!def) return null;
  if (def.kind === 'color') { if (!COLOR_ARB.test(v)) return null; return dec(def.props || ['color'], v); }
  if (def.kind === 'len' && !LEN.test(v)) return null;
  if (def.kind === 'num' && !/^-?\d+(\.\d+)?$/.test(v)) return null;
  if (neg) { if (!/^[\d.]/.test(v)) return null; v = `-${v}`; }
  return dec(def.props, v);
}

// ---------------------------------------------------------------- CSS generation
const esc = (s) => s.replace(/[^a-zA-Z0-9_-]/g, (c) => (c.charCodeAt(0) < 128 ? `\\${c}` : c)).replace(/^(\d)/, '\\3$1 ').replace(/^-(\d)/, '-\\3$1 ');
const KEYFRAMES = '@keyframes sx-spin{to{transform:rotate(360deg)}}@keyframes sx-ping{75%,100%{transform:scale(2);opacity:0}}@keyframes sx-pulse{50%{opacity:.5}}@keyframes sx-bounce{0%,100%{transform:translateY(-25%);animation-timing-function:cubic-bezier(.8,0,1,1)}50%{transform:none;animation-timing-function:cubic-bezier(0,0,.2,1)}}';
const PREFLIGHT = '*,::before,::after{box-sizing:border-box}';

/** Variant sort key: base first, then pseudo/element, then group/peer, then media by width (min ascending, max descending), dark/print last. */
const order = (variantNames) => {
  let o = 0;
  for (const n of variantNames) {
    const v = VMAP.get(n);
    if (!v) { o += /^min-/.test(n) ? 400 : 700; continue; }
    const [, kind, p] = v;
    o += kind === 'pseudo' ? 10 : kind === 'element' ? 20 : kind === 'group' ? 30 : kind === 'peer' ? 40 : kind === 'ancestor' ? 50 : kind === 'dark' ? 800 : BP[n] ? 100 + BP[n] / 10 : /^max-/.test(n) ? 700 - BP[n.slice(4)] / 10 : 600;
  }
  return o;
};

function ruleFor(cls, parsed, decls) {
  let sel = `.${esc(cls)}`; const medias = []; let after = ''; const darkRules = []; let isDark = false;
  let pre = ''; // wrapper prefix for group / peer / ancestor
  for (const name of parsed.variants) {
    const v = VMAP.get(name);
    if (!v) { // min-[..] / max-[..]
      const m = /^(min|max)-\[(.+)\]$/.exec(name); medias.push(`(${m[1]}-width:${safeValue(m[2])})`); continue;
    }
    const [, kind, p] = v;
    if (kind === 'pseudo') after += p;
    else if (kind === 'element') { after += p; if ((name === 'before' || name === 'after') && !/(^|;)content:/.test(decls)) decls = `content:var(--sx-content,"");${decls}`; }
    else if (kind === 'group') pre += `.group${p} `;
    else if (kind === 'peer') pre += `.peer${p} ~ `;
    else if (kind === 'ancestor') pre += `${p} `;
    else if (kind === 'media') medias.push(p);
    else if (kind === 'dark') isDark = true;
  }
  const importantDecls = parsed.important ? decls.split(';').filter(Boolean).map((d) => `${d}!important`).join(';') : decls;
  const body = `${pre}${sel}${after}`;
  const spaceFix = /^(space-[xy]-|divide-[xy])/.test(parsed.base) ? { sel: `${pre}${sel}${after}>:not([hidden])~:not([hidden])` } : null;
  const finalSel = spaceFix ? spaceFix.sel : body;
  const out = [];
  const wrap = (s, m) => { const r = `${s}{${importantDecls}}`; return m.length ? `@media ${m.join(' and ')}{${r}}` : r; };
  if (isDark) {
    out.push(wrap(`:root:not(.light) ${finalSel}`, [...medias, '(prefers-color-scheme:dark)']));
    out.push(wrap(`:is(.dark,[data-theme=dark]) ${finalSel}`, medias));
  } else out.push(wrap(finalSel, medias));
  return out;
}

/**
 * CSS for exactly these class names. Unknown / unsafe names are skipped (and listed in `skipped` when asked).
 * opts: { preflight:true, keyframes:true, minify:true, skipped:[] }
 */
export function generate(classes, opts = {}) {
  build();
  const seen = new Set(); const rules = [];
  const list = classes instanceof Set ? classes : new Set(classes);
  const tOrder = opts._orderIndex || (opts._orderIndex = null);
  let i = 0;
  for (const cls of list) {
    if (seen.has(cls)) continue; seen.add(cls);
    const p = parse(cls);
    const decls = p && resolve(p.base);
    if (!decls) { opts.skipped?.push(cls); continue; }
    const baseOrder = baseIndex(p.base);
    for (const css of ruleFor(cls, p, decls)) rules.push([order(p.variants), baseOrder, i++, css]);
  }
  rules.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  let css = rules.map((r) => r[3]).join(opts.minify === false ? '\n' : '');
  const usesAnim = [...seen].some((c) => /animate-(spin|ping|pulse|bounce)/.test(c));
  return `${opts.preflight === false ? '' : PREFLIGHT}${usesAnim && opts.keyframes !== false ? KEYFRAMES : ''}${css}`;
}
let IDX = null;
function baseIndex(b) { if (!IDX) { IDX = new Map(); let n = 0; for (const k of build().keys()) IDX.set(k, n++); } return IDX.get(b) ?? 1e9; }

/** Candidate class tokens from any text (HTML, JSX, Vue, PHP...). Cheap, no parsing: the engine filters real classes afterwards. */
export const CANDIDATE_RE = /[!\-a-zA-Z0-9_\[][\w\-:/%.!#,()\[\]'"=&@*+|~$^?]*[\w\]%)]|[a-z]/g;
export function extractCandidates(text) {
  const out = new Set();
  for (const m of String(text).matchAll(/[^\s"'`<>{}=;]+(?:\[[^\]\s]*\][^\s"'`<>{}=;]*)*/g)) { const t = m[0]; if (t.length <= 160) out.add(t.replace(/^[(,]+|[),.]+$/g, '')); }
  return out;
}
export function generateFromText(text, opts) { return generate([...extractCandidates(text)].filter((c) => !!parse(c)), opts); }
