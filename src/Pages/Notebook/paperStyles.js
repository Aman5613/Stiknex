// 40+ extra paper styles for the Notebook. Pure CSS gradients (no images), light + dark variants, generated from small recipes.
// paperStyleCss(id, dark) -> inline style object for the paper area (or null for the built-in styles).
const g = (c, s = 24, w = 1) => [`linear-gradient(${c} ${w}px,transparent ${w}px),linear-gradient(90deg,${c} ${w}px,transparent ${w}px)`, `${s}px ${s}px`];
// Ruled lines follow the editor's line height (var --nb-line-height) so typed text always sits on the lines.
const LH = 'var(--nb-line-height,34px)';
const lines = (c) => [`linear-gradient(transparent calc(${LH} - 1px),${c} calc(${LH} - 1px))`, `100% ${LH}`];
const dots = (c, s = 24, r = 1.5) => [`radial-gradient(${c} ${r}px,transparent ${r}px)`, `${s}px ${s}px`];
const mk = (bg, img, size, extra = {}) => ({ backgroundColor: bg, backgroundImage: img, backgroundSize: size, ...extra });

const RECIPES = [
  ['dotted-fine', 'Fine Dots', (d) => mk(d ? '#1c1c20' : '#fdfbf3', ...dots(d ? '#40404a' : '#c9c6bd', 14, 1))],
  ['dotted-large', 'Large Dots', (d) => mk(d ? '#1c1c20' : '#fdfbf3', ...dots(d ? '#4a4a55' : '#bdb9ad', 32, 2.5))],
  ['ruled-narrow', 'Narrow Ruled', (d) => mk(d ? '#1c1c20' : '#fdfbf3', ...lines(d ? '#3a3a42' : '#d9d5c6'), { backgroundAttachment: 'local' })],
  ['ruled-wide', 'Wide Ruled', (d) => mk(d ? '#1c1c20' : '#fdfbf3', ...lines(d ? '#3a3a42' : '#d9d5c6'), { backgroundAttachment: 'local' })],
  ['ruled-college', 'College Ruled', (d) => mk(d ? '#1c1c20' : '#ffffff', ...lines(d ? '#3a4a6a' : '#b8cdf0'), { backgroundAttachment: 'local' })],
  ['legal-pad', 'Legal Pad (yellow)', (d) => mk(d ? '#2a2810' : '#fff8b8', ...lines(d ? '#6a6020' : '#9fc3e8'), { backgroundAttachment: 'local' })],
  ['grid-fine', 'Fine Grid', (d) => mk(d ? '#1c1c20' : '#fdfbf3', ...g(d ? '#2a2a32' : '#e8e5dc', 12))],
  ['grid-large', 'Large Grid', (d) => mk(d ? '#1c1c20' : '#fdfbf3', ...g(d ? '#34343c' : '#dcd8cc', 40))],
  ['grid-bold', 'Bold Grid', (d) => mk(d ? '#1c1c20' : '#ffffff', ...g(d ? '#44444e' : '#b4b0a4', 28, 2))],
  ['graph-green', 'Green Engineering', (d) => mk(d ? '#10201a' : '#f1faf0', ...g(d ? '#2a5a42' : '#a5d6a7', 20))],
  ['graph-blue', 'Blue Graph', (d) => mk(d ? '#101828' : '#eef5ff', ...g(d ? '#2a4a7a' : '#9ec1f0', 20))],
  ['graph-red', 'Red Graph', (d) => mk(d ? '#281416' : '#fff3f1', ...g(d ? '#7a2a30' : '#f2aaa4', 20))],
  ['graph-purple', 'Purple Graph', (d) => mk(d ? '#1e1430' : '#f6f0ff', ...g(d ? '#52308a' : '#c9b2f0', 20))],
  ['blueprint', 'Blueprint', () => mk('#0b3d91', `${g('rgba(255,255,255,.35)', 24)[0]},${g('rgba(255,255,255,.14)', 6)[0]}`, '24px 24px,24px 24px,6px 6px,6px 6px')],
  ['chalkboard', 'Chalkboard', () => mk('#24382f', `radial-gradient(rgba(255,255,255,.05) 1px,transparent 1px)`, '6px 6px')],
  ['blackboard', 'Blackboard', () => mk('#15171a', `radial-gradient(rgba(255,255,255,.04) 1px,transparent 1px)`, '5px 5px')],
  ['parchment', 'Parchment', (d) => mk(d ? '#2b2418' : '#f3e5c0', `radial-gradient(ellipse at 20% 10%,rgba(160,110,40,${d ? '.12' : '.18'}),transparent 55%),radial-gradient(ellipse at 85% 90%,rgba(120,80,20,${d ? '.12' : '.16'}),transparent 55%)`, '100% 100%')],
  ['kraft', 'Kraft Paper', (d) => mk(d ? '#2d2418' : '#d2b48c', 'radial-gradient(rgba(90,60,20,.18) 1px,transparent 1px)', '4px 4px')],
  ['cream', 'Soft Cream', (d) => mk(d ? '#1f1d18' : '#fffbeb', 'none', 'auto')],
  ['mint', 'Mint', (d) => mk(d ? '#14201c' : '#ecfdf5', 'none', 'auto')],
  ['sky', 'Sky Blue', (d) => mk(d ? '#131c28' : '#eff6ff', 'none', 'auto')],
  ['rose', 'Rose', (d) => mk(d ? '#26151a' : '#fff1f2', 'none', 'auto')],
  ['lavender', 'Lavender', (d) => mk(d ? '#1c1628' : '#f5f3ff', 'none', 'auto')],
  ['peach', 'Peach', (d) => mk(d ? '#261a14' : '#fff4ec', 'none', 'auto')],
  ['sage', 'Sage', (d) => mk(d ? '#181e17' : '#f0f4ec', 'none', 'auto')],
  ['slate', 'Slate Gray', (d) => mk(d ? '#1a1d22' : '#f1f5f9', 'none', 'auto')],
  ['midnight', 'Midnight', () => mk('#0f172a', 'none', 'auto')],
  ['amoled', 'AMOLED Black', () => mk('#000000', 'none', 'auto')],
  ['sunset', 'Sunset Gradient', (d) => mk('#fff', `linear-gradient(160deg,${d ? '#3a1d2a,#2a1a3a' : '#ffe9d6,#ffd9ec'})`, '100% 100%')],
  ['ocean', 'Ocean Gradient', (d) => mk('#fff', `linear-gradient(160deg,${d ? '#10243a,#12303a' : '#dff3ff,#e0fbf5'})`, '100% 100%')],
  ['forest', 'Forest Gradient', (d) => mk('#fff', `linear-gradient(160deg,${d ? '#12261a,#1c2a14' : '#e4f6e4,#f3f8dc'})`, '100% 100%')],
  ['isometric', 'Isometric', (d) => mk(d ? '#1c1c20' : '#fdfbf3', `linear-gradient(30deg,${d ? '#2c2c34' : '#e3dfd3'} 1px,transparent 1px),linear-gradient(150deg,${d ? '#2c2c34' : '#e3dfd3'} 1px,transparent 1px),linear-gradient(90deg,${d ? '#2c2c34' : '#e3dfd3'} 1px,transparent 1px)`, '28px 48px,28px 48px,28px 48px')],
  ['hex-dots', 'Staggered Dots', (d) => mk(d ? '#1c1c20' : '#fdfbf3', `radial-gradient(${d ? '#3d3d46' : '#cfcbbf'} 1.4px,transparent 1.4px),radial-gradient(${d ? '#3d3d46' : '#cfcbbf'} 1.4px,transparent 1.4px)`, '24px 24px,24px 24px', { backgroundPosition: '0 0,12px 12px' })],
  ['checkers', 'Checkerboard', (d) => mk(d ? '#1c1c20' : '#fdfbf3', `conic-gradient(${d ? '#26262c' : '#ece8dc'} 25%,transparent 0 50%,${d ? '#26262c' : '#ece8dc'} 0 75%,transparent 0)`, '32px 32px')],
  ['diagonal', 'Diagonal Lines', (d) => mk(d ? '#1c1c20' : '#fdfbf3', `repeating-linear-gradient(45deg,${d ? '#2a2a31' : '#e6e2d6'} 0 1px,transparent 1px 14px)`, 'auto')],
  ['crosshatch', 'Crosshatch', (d) => mk(d ? '#1c1c20' : '#fdfbf3', `repeating-linear-gradient(45deg,${d ? '#2a2a31' : '#e6e2d6'} 0 1px,transparent 1px 12px),repeating-linear-gradient(-45deg,${d ? '#2a2a31' : '#e6e2d6'} 0 1px,transparent 1px 12px)`, 'auto')],
  ['music', 'Music Staff', (d) => mk(d ? '#1c1c20' : '#fffefa', `repeating-linear-gradient(${d ? '#555560' : '#8a8a8a'} 0 1px,transparent 1px 10px)`, '100% 100px', { backgroundRepeat: 'repeat' })],
  ['cornell', 'Cornell (margin + lines)', (d) => mk(d ? '#1c1c20' : '#fffefa', `linear-gradient(90deg,transparent 168px,${d ? '#7a3040' : '#f4a3ab'} 168px,${d ? '#7a3040' : '#f4a3ab'} 170px,transparent 170px),${lines(d ? '#3a3a42' : '#dcd8cc')[0]}`, `100% 100%,100% ${LH}`, { backgroundAttachment: 'local' })],
  ['margin-red', 'Red Margin', (d) => mk(d ? '#1c1c20' : '#fffefa', `linear-gradient(90deg,transparent 78px,${d ? '#7a3040' : '#f4a3ab'} 78px,${d ? '#7a3040' : '#f4a3ab'} 80px,transparent 80px),${lines(d ? '#3a3a42' : '#dcd8cc')[0]}`, `100% 100%,100% ${LH}`, { backgroundAttachment: 'local' })],
  ['todo-checks', 'To-do Rows', (d) => mk(d ? '#1c1c20' : '#fdfbf3', `linear-gradient(transparent calc(${LH} - 1px),${d ? '#3a3a42' : '#e0dccf'} calc(${LH} - 1px))`, `100% ${LH}`, { backgroundAttachment: 'local' })],
  ['calligraphy', 'Calligraphy Guides', (d) => mk(d ? '#1c1c20' : '#fffefa', `linear-gradient(${d ? '#3a3a42' : '#d6d2c4'} 1px,transparent 1px),linear-gradient(${d ? '#2a2a31' : '#ebe7da'} 1px,transparent 1px),linear-gradient(${d ? '#2a2a31' : '#ebe7da'} 1px,transparent 1px)`, '100% 72px,100% 72px,100% 72px', { backgroundPosition: '0 36px,0 18px,0 54px' })],
  ['starry', 'Starry Night', () => mk('#0a0f24', 'radial-gradient(#fff 0.6px,transparent 0.8px),radial-gradient(rgba(255,255,255,.6) 0.5px,transparent 0.7px)', '90px 90px,47px 47px')],
  ['sepia-dots', 'Sepia Dots', (d) => mk(d ? '#241d12' : '#f4ecd8', ...dots(d ? '#4a3d26' : '#cdbd98', 22, 1.5))],
];
const GRID = (kind) => kind;
export const PAPER_STYLES = RECIPES.map(([id, label]) => ({ id, label, icon: 'fa-solid fa-note-sticky' }));
const BY = new Map(RECIPES.map((r) => [r[0], r[2]]));
export function paperStyleCss(id, dark = false) {
  const f = BY.get(id); if (!f) return null;
  const s = f(!!dark); s.backgroundImage = s.backgroundImage || 'none';
  return s;
}
export const isExtraPaper = (id) => BY.has(id);
void GRID;
