import assert from 'node:assert/strict';
import { restoreIconsUrl, isIconsRequest } from '../api/_utils/icons/handler.js';
import { buildCatalog, catalogSearch, resolveName, catalogTotal } from '../api/_utils/icons/src/lib/catalog.js';
import { buildSvg, iconClass } from '../api/_utils/icons/src/lib/svg.js';

// ---- vercel rewrite -> express url
let r = restoreIconsUrl({ url: '/api/auth?__ic=api%2Fsearch&q=home&page=2' });
assert.equal(r.url, '/api/search?q=home&page=2'); assert.deepEqual(r.query, { q: 'home', page: '2' });
r = restoreIconsUrl({ url: '/api/auth?__ic=svg/line/home.svg&size=32' });
assert.equal(r.url, '/svg/line/home.svg?size=32');
r = restoreIconsUrl({ url: '/icon-api/css/bundle.css?icons=home,github' });
assert.equal(r.url, '/css/bundle.css?icons=home%2Cgithub'); // %2C decodes to a comma in express
r = restoreIconsUrl({ url: '/api/auth?__ic=stiknex.css' });
assert.equal(r.url, '/stiknex.css');
assert.ok(isIconsRequest({ url: '/api/auth?__ic=x' }) && isIconsRequest({ url: '/icon-api/x' }) && !isIconsRequest({ url: '/api/auth?action=login' }));

// ---- in-memory catalog: 3 sets, 90k synthetic icons, search speed + correctness
const words = ['arrow', 'home', 'user', 'heart', 'star', 'mail', 'cloud', 'lock', 'camera', 'chart', 'github', 'google', 'settings', 'search', 'phone', 'cart', 'check', 'close', 'menu', 'file'];
const sets = [
  { id: 'line', name: 'Line', total: 30000, style: 'line', dim: '2d', kind: 'icons', rank: 1, licenseClass: 'permissive', license: {}, author: {}, animCount: 0, category: '', sample: '' },
  { id: 'brand', name: 'Brand', total: 30000, style: 'brand', dim: '2d', kind: 'brand', rank: 3, licenseClass: 'permissive', license: {}, author: {}, animCount: 0, category: '', sample: '' },
  { id: 'fluent-3d', name: 'Fluent 3D', total: 30000, style: 'color', dim: '3d', kind: 'icons', rank: 9, licenseClass: 'permissive', license: {}, author: {}, animCount: 0, category: '', sample: '' },
];
const snap = { v: 1, sets, cats: ['Interface', 'Brands'], names: [], set: [], catIdx: [], col: [], mo: [], tags: [] };
for (let s = 0; s < 3; s++) for (let i = 0; i < 30000; i++) {
  const w = words[i % words.length];
  snap.names.push(i < 20 ? w : `${w}-${i}`); snap.set.push(s); snap.catIdx.push(s === 1 ? 1 : 0); snap.col.push(s === 2 ? 1 : 0); snap.mo.push(0); snap.tags.push(`${words[(i + 3) % words.length]} tag`);
}
buildCatalog(snap);
assert.equal(catalogTotal(), 90000);
let t = performance.now();
const res = catalogSearch({ q: 'hom', size: 80 });
const ms = performance.now() - t;
assert.ok(res.total > 1000 && res.ids.length === 80, 'prefix search finds many');
assert.ok(ms < 200, `search should be fast (took ${ms.toFixed(1)} ms)`);
t = performance.now(); catalogSearch({ q: 'hoem', size: 80 }); // typo
assert.ok(catalogSearch({ q: 'hoem', size: 20 }).total > 0, 'typo tolerance');
assert.ok(catalogSearch({ q: 'arrow', set: 'brand', size: 20 }).total <= catalogSearch({ q: 'arrow', size: 20 }).total, 'set filter narrows');
assert.equal(catalogSearch({ q: '', dim: '3d', size: 5 }).total, 30000);
assert.deepEqual(resolveName('home'), { set: 'line', name: 'home' });
assert.deepEqual(resolveName('brand-github'), { set: 'brand', name: 'github' });
console.log(`iconsServer tests ok (search ${ms.toFixed(1)} ms on 90k icons)`);
