import archiver from 'archiver';
import fs from 'node:fs';

export function writeZip(outPath, files, extra = {}) {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(outPath);
    const zip = archiver('zip', { zlib: { level: 6 } });
    out.on('close', () => resolve(zip.pointer()));
    out.on('error', reject); zip.on('error', reject);
    zip.pipe(out);
    for (const [name, buf] of files) zip.append(buf, { name });
    for (const [name, text] of Object.entries(extra)) zip.append(Buffer.from(text, 'utf8'), { name });
    zip.finalize();
  });
}
