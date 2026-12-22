// Smoke test of the built script tags in a fresh window, in the order a page loads them. Run after `npm run build`.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error jsdom ships no types and @types/jsdom is not installed.
import { JSDOM } from 'jsdom';

const files = ['dist/date3.global.js', 'dist/date3.compat.daterangepicker.js', 'dist/date3.compat.datepicker.js'];
const missing = files.filter((f) => !existsSync(resolve(f)));
if (missing.length) console.warn(`compat smoke test skipped, run \`npm run build\` first: missing ${missing.join(', ')}`);

describe.skipIf(missing.length > 0)('built compat script tags', () => {
    it('add working $.fn.daterangepicker and $.fn.datepicker', () => {
        const { window } = new JSDOM('<input id="r"><input id="d">', { runScripts: 'dangerously' });
        for (const file of ['node_modules/jquery/dist/jquery.js', ...files]) {
            const script = window.document.createElement('script');
            script.textContent = readFileSync(resolve(file), 'utf8');
            window.document.body.append(script);
        }
        const $ = window.jQuery;
        $('#r').daterangepicker({ startDate: '2026-03-02', endDate: '2026-03-05', locale: { format: 'YYYY-MM-DD' } });
        expect($('#r').val()).toBe('2026-03-02 - 2026-03-05');
        expect($('#r').data('daterangepicker').endDate.format('DD.MM')).toBe('05.03');
        $('#d').datepicker({ format: 'dd.mm.yyyy' }).datepicker('setDate', '2026-03-02');
        expect($('#d').val()).toBe('02.03.2026');
        window.close();
    });
});
