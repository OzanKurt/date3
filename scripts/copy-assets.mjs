// Types the CSS import, and ships the CSS and script-tag builds into a sibling laravel-date3 checkout (when present) so it works from Git.
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';

writeFileSync('dist/css.d.ts', 'export {};\n');
const list = (dir, re) => (existsSync(dir) ? readdirSync(dir).filter((f) => re.test(f)).map((f) => `${dir}/${f}`) : []);
const files = [
    ...['src/date3.css', 'dist/date3.global.js'].filter((f) => existsSync(f)),
    ...list('src/themes', /\.css$/),
    ...list('dist', /^date3\.compat\..*\.js$/),
];
const laravel = process.env.DATE3_LARAVEL ?? '../laravel-date3';
if (existsSync(`${laravel}/composer.json`)) {
    mkdirSync(`${laravel}/resources/dist`, { recursive: true });
    for (const f of files) copyFileSync(f, `${laravel}/resources/dist/${f.split('/').pop()}`);
    console.log(`assets: ok, copied ${files.length} to ${laravel}/resources/dist`);
} else console.log(`assets: ok (no ${laravel} checkout, Laravel dist not refreshed)`);
