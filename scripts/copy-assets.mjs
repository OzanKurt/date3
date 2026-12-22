// Types the CSS import, marks the React entry as a client module, and ships the CSS and script-tag builds into a sibling laravel-date3 checkout (when present) so it works from Git.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

writeFileSync('dist/css.d.ts', 'export {};\n');
const react = 'dist/frameworks/react.js';
writeFileSync(react, '"use client";\n' + readFileSync(react, 'utf8'));
const list = (dir, re) => (existsSync(dir) ? readdirSync(dir).filter((f) => re.test(f)).map((f) => `${dir}/${f}`) : []);
const files = [
    ...['src/date3.css', 'dist/date3.global.js'].filter((f) => existsSync(f)),
    ...list('src/themes', /\.css$/),
    ...list('dist', /^date3\.compat\..*\.js$/),
];
const laravel = process.env.DATE3_LARAVEL ?? '../laravel-date3';
if (existsSync(`${laravel}/composer.json`)) {
    mkdirSync(`${laravel}/resources/dist`, { recursive: true });
    // The maps are not shipped (the asset route serves no .map), so the Laravel copies drop the reference to them.
    for (const f of files) writeFileSync(`${laravel}/resources/dist/${f.split('/').pop()}`, readFileSync(f, 'utf8').replace(/\n?\/\/# sourceMappingURL=\S+\s*$/, '\n'));
    console.log(`assets: ok, copied ${files.length} to ${laravel}/resources/dist`);
} else console.log(`assets: ok (no ${laravel} checkout, Laravel dist not refreshed)`);
