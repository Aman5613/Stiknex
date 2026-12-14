#!/usr/bin/env node
// npx sx-classes build ./src -o sx.css   |   npx sx-classes info md:hover:bg-teal-500/50   |   npx sx-classes search flex
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const E = await import(pathToFileURL(path.join(here, '..', 'engine.mjs')));
const { findClasses } = await import(pathToFileURL(path.join(here, '..', 'vite.mjs')));
const [cmd, a, ...rest] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
if (cmd === 'build') {
  const dir = a || '.'; const out = flag('-o', 'sx-classes.css');
  const used = findClasses(path.resolve(dir));
  const css = E.generate(used); fs.writeFileSync(out, css);
  console.log(`${used.size} classes -> ${out} (${(css.length / 1024).toFixed(1)} KB)`);
} else if (cmd === 'info' && a) {
  const sk = []; const css = E.generate([a, ...rest], { minify: false, preflight: false, skipped: sk });
  console.log(css || `"${a}" is not a valid class`);
} else if (cmd === 'search' && a) {
  const q = a.toLowerCase(); const hits = E.base().filter((c) => c.includes(q)); console.log(hits.slice(0, 40).join('\n')); console.log(`\n${hits.length} match(es) of ${E.stats().base}`);
} else if (cmd === 'stats') console.log(E.stats());
else console.log('usage: sx-classes build <dir> [-o file.css] | info <class...> | search <text> | stats');
