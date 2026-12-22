// Gzip sizes of the script-tag builds and the adapter entries (without the shared chunks they import); run before and after core changes.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const dist = existsSync('dist') ? readdirSync('dist') : [];
for (const f of dist.filter((f) => /^date3\.(global|compat\..*)\.js$/.test(f))) {
    console.log(f.padEnd(32), (gzipSync(readFileSync(`dist/${f}`)).length / 1024).toFixed(1) + ' KB');
}
for (const f of ['react', 'vue', 'alpine', 'svelte', 'jquery', 'angular/index', 'angular/date3.directive']) {
    const file = `dist/frameworks/${f}.js`;
    if (existsSync(file)) console.log(`frameworks/${f}.js`.padEnd(32), (gzipSync(readFileSync(file)).length / 1024).toFixed(1) + ' KB');
}
