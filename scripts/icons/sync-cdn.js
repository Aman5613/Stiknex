/** Copies the browser runtime from the npm package into server/public (served as /stiknex.js + /stiknex.css). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '..', '..', 'packages', 'sx-icon');
const dst = path.join(here, '..', 'public');
fs.mkdirSync(dst, { recursive: true });
for (const f of ['stiknex.js', 'stiknex.css']) fs.copyFileSync(path.join(src, f), path.join(dst, f));
console.log('synced stiknex.js + stiknex.css ->', dst);
