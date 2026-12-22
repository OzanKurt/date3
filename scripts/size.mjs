// Gzip sizes of the script-tag builds and the adapter entries (without the shared chunks they import); run before and after core changes.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const dist = existsSync('dist') ? readdirSync('dist') : [];
// The spec caps each compat layer at 2 KB gzip; a build over it fails.
const LIMIT = 2048;
const over = [];
for (const f of dist.filter((f) => /^date3\.(global|compat\..*)\.js$/.test(f))) {
    const size = gzipSync(readFileSync(`dist/${f}`)).length;
    console.log(f.padEnd(32), (size / 1024).toFixed(1) + ' KB', `(${size} B)`);
    if (f.startsWith('date3.compat.') && size > LIMIT) over.push(`${f} ${size} B`);
}
for (const f of ['react', 'vue', 'alpine', 'svelte', 'jquery', 'angular/index', 'angular/date3.directive']) {
    const file = `dist/frameworks/${f}.js`;
    if (existsSync(file)) console.log(`frameworks/${f}.js`.padEnd(32), (gzipSync(readFileSync(file)).length / 1024).toFixed(1) + ' KB');
}
if (over.length) {
    console.error(`size: over ${LIMIT} B gzip: ${over.join(', ')}`);
    process.exit(1);
}
