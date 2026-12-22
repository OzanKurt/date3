import { describe, expect, it } from 'vitest';
import Alpine from 'alpinejs';
import { Date3 } from '../src';
import { date3Plugin } from '../src/frameworks/alpine';

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('alpine', () => {
    it('Alpine x-date3 syncs x-model', async () => {
        document.body.innerHTML = `
            <div x-data="{ due: '02.01.2026', fmt: 'DD.MM.YYYY' }">
                <input id="d" x-date3="{ format: fmt }" x-model="due">
                <span id="s" x-text="due"></span>
                <button id="b" @click="due = '09.01.2026'"></button>
                <button id="f" @click="fmt = 'YYYY-MM-DD'"></button>
            </div>`;
        Alpine.plugin(date3Plugin as never);
        Alpine.start();
        await tick();
        const el = document.getElementById('d') as HTMLInputElement;
        const inst = Date3.get(el)!;
        expect(inst.display!.value).toBe('02.01.2026');
        inst.setDate(new Date(2026, 0, 3));
        await tick();
        expect(document.getElementById('s')!.textContent).toBe('03.01.2026');
        (document.getElementById('b') as HTMLButtonElement).click();
        await tick();
        expect(inst.getDate()?.getDate()).toBe(9);
        (document.getElementById('f') as HTMLButtonElement).click();
        await tick();
        expect(Date3.get(el)).toBe(inst);
        expect(inst.display!.value).toBe('2026-01-09');
    });
});
