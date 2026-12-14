// Copies the CDN runtimes into api/_utils/classes/public (the API serves them from there). Also rebuilds sx-classes.full.js.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const pkg = path.resolve('packages/sx-classes'); const out = path.resolve('api/_utils/classes/public');
execFileSync(process.execPath, [path.resolve('node_modules/esbuild/bin/esbuild'), path.join(pkg, 'full-entry.mjs'), '--bundle', '--minify', '--format=iife', '--target=es2020', `--outfile=${path.join(pkg, 'sx-classes.full.js')}`], { stdio: 'inherit' });
fs.mkdirSync(out, { recursive: true });
for (const f of ['sx-classes.js', 'sx-classes.full.js', 'sx-classes.css']) fs.copyFileSync(path.join(pkg, f), path.join(out, f));
console.log('synced runtimes ->', path.relative(process.cwd(), out));
