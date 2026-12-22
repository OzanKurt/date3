// Fails the build when a view module was dropped from the output, as a wrong "sideEffects" list once did.
import { readFileSync, readdirSync } from 'node:fs';

const read = (files) => files.map((f) => readFileSync(f, 'utf8')).join('');
const builds = {
    global: read(['dist/date3.global.js']),
    esm: read(['dist/index.js', ...readdirSync('dist/chunks').filter((f) => f.endsWith('.js')).map((f) => `dist/chunks/${f}`)]),
};
// The element registers on import only, so the same mistake would drop it silently.
for (const file of ['dist/date3.global.js', 'dist/element.js']) {
    if (!read([file]).includes('date3-input')) {
        console.error(`check-dist: date3-input is missing from ${file}; check "sideEffects" in package.json.`);
        process.exit(1);
    }
}
for (const [name, code] of Object.entries(builds)) {
    for (const marker of ['date3__month', 'date3__year', 'date3__col', 'date3__dial']) {
        if (!code.includes(marker)) {
            console.error(`check-dist: ${marker} is missing from the ${name} build; check "sideEffects" in package.json.`);
            process.exit(1);
        }
    }
}
