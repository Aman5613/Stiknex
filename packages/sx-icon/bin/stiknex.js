#!/usr/bin/env node
/* sx-icon CLI
 *   npx sx-icon add line:home stroke:heart brand:github --out src/icons --format jsx
 *   npx sx-icon search "arrow left" --set line
 *   npx sx-icon sets
 */
const fs = require('node:fs');
const path = require('node:path');
const S = require('../stiknex.js');

const argv = process.argv.slice(2);
const cmd = argv.shift();
const flags = {};
const pos = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) { flags[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
  else pos.push(argv[i]);
}
if (flags.cdn) S.configure({ cdn: flags.cdn });

const pascal = (s) => s.replace(/(^|[^a-z0-9]+)([a-z0-9])/gi, (_, __, c) => c.toUpperCase());
const camel = (a) => a.replace(/[-:]([a-z])/gi, (_, c) => c.toUpperCase());

function toJsx(svg, comp, ts) {
  let s = svg.replace(/<svg([^>]*)>/, (m, a) => `<svg${a.replace(/\swidth="[^"]*"/, ' width="1em"').replace(/\sheight="[^"]*"/, ' height="1em"')} {...props}>`);
  s = s.replace(/\sstyle="([^"]*)"/g, (_, css) => {
    const obj = css.split(';').filter(Boolean).map((d) => { const [k, ...v] = d.split(':'); return `${camel(k.trim())}: ${JSON.stringify(v.join(':').trim())}`; });
    return ` style={{ ${obj.join(', ')} }}`;
  });
  s = s.replace(/\s(class|[a-zA-Z]+[-:][a-zA-Z:-]+)=/g, (m, a) => (a === 'class' ? ' className=' : /^(data|aria)-/.test(a) ? m : ` ${camel(a)}=`));
  const sig = ts ? `props: React.SVGProps<SVGSVGElement>` : 'props';
  return `${ts ? "import type * as React from 'react';\n\n" : ''}export default function ${comp}(${sig}) {\n  return (\n    ${s}\n  );\n}\n`;
}

async function add() {
  if (!pos.length) return console.error('usage: sx-icon add <name | set:name> [...] [--out dir] [--format svg|jsx|tsx]');
  const out = flags.out || 'icons';
  const fmt = flags.format || 'svg';
  fs.mkdirSync(out, { recursive: true });
  for (const id of pos) {
    try {
      const svg = await S.fetchSvg(id);
      const [set, name] = id.includes(':') ? id.split(':') : ['', id];
      const base = set ? `${set}-${name}` : name; // "home" or "line:home"
      if (fmt === 'svg') fs.writeFileSync(path.join(out, `${base}.svg`), svg + '\n');
      else {
        const comp = /^[0-9]/.test(pascal(base)) ? `Icon${pascal(base)}` : pascal(base);
        fs.writeFileSync(path.join(out, `${comp}.${fmt}`), toJsx(svg, comp, fmt === 'tsx'));
      }
      console.log('+', id);
    } catch (e) { console.error('x', id, '-', e.message); }
  }
}

async function searchCmd() {
  const q = pos.join(' ');
  const r = await S.search(q, { set: flags.set, limit: Number(flags.limit) || 20 });
  console.log(`${r.total} results for "${q}"\n`);
  for (const i of r.items) console.log(`${i.id.padEnd(40)} class="sx ${i.class}"`);
}

async function setsCmd() {
  const r = await S.sets();
  for (const s of r.sets) console.log(`${s.id.padEnd(24)} ${String(s.total).padStart(6)}  ${s.name}  [${s.license?.spdx || s.license?.title || '?'}]`);
}

({ add, search: searchCmd, sets: setsCmd }[cmd] || (async () => console.log('commands: add | search | sets   (env STIKNEX_CDN or --cdn <url>)')))().catch((e) => { console.error(e.message); process.exit(1); });
