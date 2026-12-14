#!/usr/bin/env node
/* sx-fonts CLI
 *   npx sx-fonts search "open sans"
 *   npx sx-fonts add inter poppins --weights 400,700 --italic --out public/fonts   (downloads woff2 + fonts.css + licence notes)
 */
const fs = require('node:fs');
const path = require('node:path');
const S = require('../stiknex-fonts.js');

const argv = process.argv.slice(2);
const cmd = argv.shift();
const flags = {}; const pos = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) flags[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  else pos.push(argv[i]);
}
if (flags.cdn || process.env.SX_FONTS_CDN) S.configure({ cdn: flags.cdn || process.env.SX_FONTS_CDN });
const origin = () => new URL(S.configure({}).cdn).origin;

async function main() {
  if (cmd === 'search') {
    const r = await S.search(pos.join(' '), { cat: flags.cat, lang: flags.lang });
    for (const f of r.items) console.log(`${f.slug.padEnd(28)} ${f.category.padEnd(11)} ${f.license.padEnd(10)} weights ${f.weights.join(',')}`);
    console.log(`${r.total} match(es)`);
  } else if (cmd === 'add') {
    if (!pos.length) throw new Error('usage: sx-fonts add <family-slug...> [--weights 400,700] [--italic] [--out public/fonts]');
    const out = path.resolve(flags.out || 'public/fonts');
    const want = flags.weights ? String(flags.weights).split(',').map(Number) : null;
    const publicPath = String(flags.public || '').replace(/\/$/, '');
    let css = ''; let notice = '';
    for (const slug of pos) {
      const f = await S.family(slug);
      const classes = f.weights.filter((w) => !want || want.includes(w)).flatMap((w) => [S.classFor(slug, w, false)].concat(flags.italic && f.styles.includes('italic') ? [S.classFor(slug, w, true)] : []));
      if (!classes.length) { console.error(`${slug}: no matching weights (has ${f.weights.join(',')})`); continue; }
      let c = await (await fetch(S.cssUrl(classes))).text();
      for (const u of new Set([...c.matchAll(/url\(([^)]+\.woff2)\)/g)].map((m) => m[1]))) {
        const abs = u.startsWith('/') ? origin() + u : u;
        const rel = abs.split('/f/')[1];
        const dest = path.join(out, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, Buffer.from(await (await fetch(abs)).arrayBuffer()));
        c = c.split(`url(${u})`).join(`url(${publicPath ? publicPath + '/' : ''}${rel})`);
      }
      css += c;
      notice += `${f.name} - ${f.license} - ${f.copyright || f.author || 'see upstream project'}\n`;
      console.log(`+ ${f.name}: ${classes.join(' ')}`);
    }
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'fonts.css'), css);
    fs.writeFileSync(path.join(out, 'FONT-LICENSES.txt'), `Fonts keep their original open licences. Keep this file with the fonts.\n\n${notice}`);
    console.log(`Wrote ${path.join(out, 'fonts.css')}  (link it, or @import it)`);
  } else {
    console.log('sx-fonts <search|add> ...\n  search "<name>" [--cat serif] [--lang hindi]\n  add <slug...> [--weights 400,700] [--italic] [--out public/fonts] [--public /fonts]');
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
