// Reference spec for the docs (which classes each page lists). The CSS shown next to each class comes from the real engine at runtime.
const rem = (n) => `${n / 4}rem`;
const SCALE = [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64, 96];
const sp = (prefix, props) => SCALE.map((n) => [`${prefix}-${n}`, props.map((p) => `${p}: ${n === 0 ? '0' : rem(n)}`).join('; ')]);
const kv = (prefix, prop, vals) => vals.map((v) => [`${prefix}-${v}`, `${prop}: ${v}`]);
const COLORS = ['slate', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink'];

export const SECTIONS = {
  layout: { title: 'Layout', lead: 'Display, position, overflow and stacking.', groups: [
    ['Display', [...['block', 'inline-block', 'inline', 'flex', 'inline-flex', 'grid', 'inline-grid', 'hidden'].map((v) => [v, `display: ${v === 'hidden' ? 'none' : v}`])]],
    ['Position', kv('', 'position', []).concat(['static', 'fixed', 'absolute', 'relative', 'sticky'].map((v) => [v, `position: ${v}`]))],
    ['Overflow', ['auto', 'hidden', 'visible', 'scroll'].map((v) => [`overflow-${v}`, `overflow: ${v}`])],
    ['Z-index', [0, 10, 20, 30, 40, 50].map((v) => [`z-${v}`, `z-index: ${v}`])],
  ] },
  flex: { title: 'Flexbox & Grid', lead: 'Alignment and track utilities.', groups: [
    ['Direction', ['row', 'row-reverse', 'col', 'col-reverse'].map((v) => [`flex-${v}`, `flex-direction: ${v.replace('col', 'column')}`])],
    ['Justify', [['start', 'flex-start'], ['center', 'center'], ['end', 'flex-end'], ['between', 'space-between'], ['around', 'space-around']].map(([k, v]) => [`justify-${k}`, `justify-content: ${v}`])],
    ['Align items', [['start', 'flex-start'], ['center', 'center'], ['end', 'flex-end'], ['stretch', 'stretch']].map(([k, v]) => [`items-${k}`, `align-items: ${v}`])],
    ['Grid columns', [1, 2, 3, 4, 5, 6, 12].map((n) => [`grid-cols-${n}`, `grid-template-columns: repeat(${n}, minmax(0, 1fr))`])],
    ['Gap', sp('gap', ['gap'])],
  ] },
  spacing: { title: 'Spacing', lead: 'Padding and margin on the 4px scale.', groups: [
    ['Padding', sp('p', ['padding'])], ['Padding X', sp('px', ['padding-left', 'padding-right'])], ['Padding Y', sp('py', ['padding-top', 'padding-bottom'])],
    ['Margin', sp('m', ['margin'])], ['Margin X', sp('mx', ['margin-left', 'margin-right'])], ['Margin Y', sp('my', ['margin-top', 'margin-bottom'])],
  ] },
  sizing: { title: 'Sizing', lead: 'Width, height and limits.', groups: [
    ['Width', [...sp('w', ['width']), ['w-full', 'width: 100%'], ['w-screen', 'width: 100vw'], ['w-auto', 'width: auto']]],
    ['Height', [...sp('h', ['height']), ['h-full', 'height: 100%'], ['h-screen', 'height: 100vh']]],
    ['Max width', [['sm', 24], ['md', 28], ['lg', 32], ['xl', 36], ['2xl', 42], ['4xl', 56], ['7xl', 80]].map(([k, v]) => [`max-w-${k}`, `max-width: ${v}rem`])],
  ] },
  typography: { title: 'Typography', lead: 'Size, weight, alignment and colour of text.', groups: [
    ['Font size', [['xs', .75], ['sm', .875], ['base', 1], ['lg', 1.125], ['xl', 1.25], ['2xl', 1.5], ['3xl', 1.875], ['4xl', 2.25], ['5xl', 3]].map(([k, v]) => [`text-${k}`, `font-size: ${v}rem`])],
    ['Font weight', [100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => [`font-${w}`, `font-weight: ${w}`])],
    ['Text align', ['left', 'center', 'right', 'justify'].map((v) => [`text-${v}`, `text-align: ${v}`])],
    ['Text colour', COLORS.flatMap((c) => [100, 500, 900].map((s) => [`text-${c}-${s}`, `color: var(--sx-${c}-${s})`]))],
  ] },
  backgrounds: { title: 'Backgrounds & Borders', lead: 'Colours, radius and borders.', groups: [
    ['Background colour', COLORS.flatMap((c) => [100, 500, 900].map((s) => [`bg-${c}-${s}`, `background-color: var(--sx-${c}-${s})`]))],
    ['Border radius', [['none', 0], ['sm', .125], ['md', .375], ['lg', .5], ['xl', .75], ['2xl', 1], ['3xl', 1.5]].map(([k, v]) => [`rounded-${k}`, `border-radius: ${v}rem`]).concat([['rounded-full', 'border-radius: 9999px']])],
    ['Border width', [0, 1, 2, 4, 8].map((n) => [`border-${n}`, `border-width: ${n}px`])],
  ] },
  effects: { title: 'Effects & Animation', lead: 'Shadows, opacity, transitions and ready-made animations.', groups: [
    ['Shadow', ['sm', 'md', 'lg', 'xl', '2xl'].map((s) => [`shadow-${s}`, 'box-shadow: …'])],
    ['Opacity', [0, 25, 50, 75, 100].map((n) => [`opacity-${n}`, `opacity: ${n / 100}`])],
    ['Animation', ['spin', 'ping', 'pulse', 'bounce', 'fade-in', 'slide-up', 'zoom-in', 'shake', 'flip'].map((a) => [`animate-${a}`, `animation: sx-${a} …`])],
  ] },
};
export const SECTION_KEYS = Object.keys(SECTIONS);
