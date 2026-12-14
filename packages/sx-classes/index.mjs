// sx-classes: plain utility class names -> CSS. `import { generate } from 'sx-classes'`
export { generate, generateFromText, extractCandidates, parse, resolve, table, base, variants, stats, safeValue, PALETTES, SHADES, VERSION } from './engine.mjs';
export const cssUrl = (classes, api = 'https://stiknex.site/class-api') => `${api.replace(/\/$/, '')}/css?c=${[...classes].map(encodeURIComponent).join(',')}`;
import * as E from './engine.mjs';
export default { ...E, cssUrl };
