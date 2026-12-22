// Gzip sizes of the script-tag builds; run before and after core changes.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const dist = existsSync('dist') ? readdirSync('dist') : [];
for (const f of dist.filter((f) => /^date3\.(global|compat\..*)\.js$/.test(f))) {
    console.log(f.padEnd(32), (gzipSync(readFileSync(`dist/${f}`)).length / 1024).toFixed(1) + ' KB');
}
