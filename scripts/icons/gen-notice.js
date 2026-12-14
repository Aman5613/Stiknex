/** Writes NOTICE.md (attribution for every set) into the npm package + web/public.   npm run notice */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { publicSet } from '../../api/_utils/icons/src/lib/sets.js';
import { allowedClasses, isBrand, licenseClass } from '../../api/_utils/icons/src/lib/licenses.js';

const require = createRequire(import.meta.url);
const { locate } = require('@iconify/json');
const collections = JSON.parse(fs.readFileSync(path.join(path.dirname(path.dirname(locate('lucide'))), 'collections.json'), 'utf8'));
const allowed = allowedClasses();
const sets = Object.entries(collections).filter(([, c]) => allowed.has(licenseClass(c.license?.spdx)));

let md = `# Third-party icon licences\n\nStiknex Icons redistributes open-source icon sets. Each set keeps its original licence and copyright.\nBrand logos are trademarks of their respective owners and are shown for identification only.\n\n| Stiknex set (original) | Author | Licence | Source |\n|---|---|---|---|\n`;
for (const [p, c] of sets) {
  md += `| ${publicSet(p).name}${isBrand(p, c) ? ' (brand logos)' : ''} - based on ${c.name} | ${c.author?.name || ''} | ${c.license?.title || c.license?.spdx} | ${c.author?.url || c.license?.url || `https://icon-sets.iconify.design/${p}/`} |\n`;
}
const out = [path.join('..', 'packages', 'sx-icon', 'NOTICE.md'), path.join('..', 'web', 'public', 'NOTICE.md')];
for (const f of out) fs.writeFileSync(f, md);
console.log(`NOTICE.md written (${sets.length} sets) ->`, out.join(', '));
