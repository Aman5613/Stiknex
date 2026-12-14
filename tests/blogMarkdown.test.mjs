import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests', '_BlogMarkdown.test-build.mjs');
await build({ entryPoints: [path.join(ROOT, 'src/Component/Blog/BlogMarkdown.jsx')], bundle: true, format: 'esm', outfile: OUT, packages: 'external', jsx: 'automatic', logLevel: 'silent' });
const { toBlocks } = await import(OUT);
fs.unlinkSync(OUT);
let bad = 0;
const check = (name, cond) => { if (!cond) bad++; console.log(cond ? 'PASS' : 'FAIL', name); };

const sample = `# Title

## 1. What It Is and Why It Matters

> 💡 **Tip:** This is the most useful sentence in the section.

Normal paragraph text here, explaining the idea in plain words.

## 6. Comparison Table: Old Way vs New Way

| Approach | Speed | Notes |
| --- | --- | --- |
| Old way | Slow | Needs manual work |
| New way | Fast | Automated |

### A code example

\`\`\`javascript
function add(a, b) {
  return a + b;
}
\`\`\`

- bullet one
- bullet two

1. step one
2. step two
`;

const blocks = toBlocks(sample);
check('heading h1 present', blocks.some((b) => b.type === 'heading' && b.level === 1));
check('heading h2 "What It Is"', blocks.some((b) => b.type === 'heading' && b.level === 2 && /What It Is/.test(b.text)));
const quote = blocks.find((b) => b.type === 'quote');
check('callout parsed', !!quote && quote.text.startsWith('💡'));
const table = blocks.find((b) => b.type === 'table');
check('table header parsed', !!table && table.header.join(',') === 'Approach,Speed,Notes');
check('table rows parsed (2 data rows)', !!table && table.rows.length === 2);
const code = blocks.find((b) => b.type === 'code');
check('code block parsed with language', !!code && code.lang === 'javascript' && code.text.includes('function add'));
check('ul parsed', blocks.some((b) => b.type === 'ul' && b.items.length === 2));
check('ol parsed', blocks.some((b) => b.type === 'ol' && b.items.length === 2));
process.exit(bad ? 1 : 0);
