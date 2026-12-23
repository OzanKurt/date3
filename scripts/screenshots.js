/**
 * The README's images, captured from examples/showcase.html.
 *
 * Run with `npm run build`, then `npm run screenshots`. Loads the page from the
 * Laragon vhost (override with SCREENSHOT_BASE; no dev server is started),
 * opens one picker per shot with Playwright and writes PNGs into docs/images/,
 * clipped to that field and its popup. Fixed viewport, deviceScaleFactor 2,
 * reduced motion and animations disabled, and every wait is a condition.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const outDir = resolve(import.meta.dirname, '../docs/images');
const base = (process.env.SCREENSHOT_BASE ?? 'http://date3.localhost').replace(/\/$/, '');
const VIEWPORT = { width: 1000, height: 1000 };
const PAD = 16;

const SHOTS = [
    { file: 'range-presets.png', field: 'stay', scheme: 'light' },
    { file: 'date.png', field: 'arrival', scheme: 'light' },
    { file: 'time-dial.png', field: 'checkin', scheme: 'light' },
    { file: 'datetime.png', field: 'pickup', scheme: 'light' },
    { file: 'turkish.png', field: 'teslim', scheme: 'light' },
    { file: 'dark.png', field: 'blackout', scheme: 'dark' },
    { file: 'clock.png', field: 'departure', scheme: 'light' },
    { file: 'lcd.png', field: 'wakeup', scheme: 'dark' },
];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, reducedMotion: 'reduce' });
const page = await context.newPage();

mkdirSync(outDir, { recursive: true });

try {
    for (const shot of SHOTS) {
        await page.emulateMedia({ colorScheme: shot.scheme, reducedMotion: 'reduce' });
        await page.goto(`${base}/examples/showcase.html?scheme=${shot.scheme}`, { waitUntil: 'load' });
        await page.locator('body[data-ready="true"]').waitFor();

        // Only the shot's field stays visible, so the padding around the popup shows no neighbours.
        await page.addStyleTag({ content: `h1, .field:not(#field-${shot.field}) { visibility: hidden; }` });
        await page.evaluate((field) => window.showcase[field].open(), shot.field);
        const popup = page.locator('.date3__popup');
        await popup.waitFor();

        // Time columns scroll to the selected option one frame after rendering.
        await page.waitForFunction(() =>
            [...document.querySelectorAll('.date3__col')].every((col) => {
                const selected = col.querySelector('.is-selected');
                const a = col.getBoundingClientRect();
                const b = selected.getBoundingClientRect();
                return b.top >= a.top - 1 && b.bottom <= a.bottom + 1;
            }),
        );

        // open() focuses the popup; drop the ring and keep the pointer off every button.
        await page.evaluate(() => document.activeElement.blur());
        await page.mouse.move(0, 0);

        const boxes = [await page.locator(`#field-${shot.field}`).boundingBox(), await popup.boundingBox()];
        const x = Math.min(...boxes.map((b) => b.x)) - PAD;
        const y = Math.min(...boxes.map((b) => b.y)) - PAD;
        const right = Math.max(...boxes.map((b) => b.x + b.width)) + PAD;
        const bottom = Math.max(...boxes.map((b) => b.y + b.height)) + PAD;

        const png = await page.screenshot({ clip: { x, y, width: right - x, height: bottom - y }, animations: 'disabled', caret: 'hide' });
        writeFileSync(resolve(outDir, shot.file), png);
        console.log(`${shot.file.padEnd(20)} ${(png.length / 1024).toFixed(1)} KB`);
    }
} finally {
    await browser.close();
}
