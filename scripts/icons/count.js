/** How many icons exist vs how many your licence policy allows.   node scripts/count.js */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { allowedClasses, licenseClass } from '../../api/_utils/icons/src/lib/licenses.js';

const require = createRequire(import.meta.url);
const { locate } = require('@iconify/json');
const cols = JSON.parse(fs.readFileSync(path.join(path.dirname(path.dirname(locate('lucide'))), 'collections.json'), 'utf8'));
const allowed = allowedClasses();
const sum = {};
let all = 0;
for (const c of Object.values(cols)) {
  const k = licenseClass(c.license?.spdx);
  sum[k] = (sum[k] || { sets: 0, icons: 0 });
  sum[k].sets++; sum[k].icons += c.total || 0; all += c.total || 0;
}
console.log(`Iconify total: ${all} icons in ${Object.keys(cols).length} sets`);
console.table(sum);
console.log('allowed now:', [...allowed].join(', '));
console.log('will ingest:', Object.entries(sum).filter(([k]) => allowed.has(k)).reduce((a, [, v]) => a + v.icons, 0));
