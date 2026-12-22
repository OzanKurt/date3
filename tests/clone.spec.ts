import { afterEach, describe, expect, it } from 'vitest';
import { Date3, autoInit, date3 } from '../src';
import { mount } from './helpers';

const tick = () => new Promise((r) => setTimeout(r));
let stop = () => {};

afterEach(() => {
    stop();
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
});

describe('copy of an initialised field', () => {
    const field = (attrs: string) => {
        const form = mount(`<form><div><input type="date" name="d" value="2026-01-02" ${attrs}></div></form>`) as HTMLFormElement;
        return { form, row: form.firstElementChild as HTMLElement };
    };
    const check = (copy: HTMLElement) => {
        const input = copy.querySelector('input')!;
        expect(copy.querySelectorAll('.date3__display').length).toBe(1);
        const instance = Date3.get(input)!;
        expect(instance.getDate()?.getDate()).toBe(2);
        instance.pick(new Date(2026, 0, 5));
        expect(input.value).toBe('2026-01-05');
        instance.destroy();
        expect([input.type, input.hidden, input.hasAttribute('aria-hidden')]).toEqual(['date', false, false]);
        expect(copy.querySelector('.date3__display')).toBeNull();
    };

    it('is rebuilt by auto-init', async () => {
        const { form, row } = field('data-date3');
        stop = autoInit();
        const copy = row.cloneNode(true) as HTMLElement;
        form.append(copy);
        await tick();
        check(copy);
        expect(row.querySelectorAll('.date3__display').length).toBe(1);
    });
    it('is rebuilt by date3()', () => {
        const { form, row } = field('');
        date3(row.querySelector('input')!);
        const copy = row.cloneNode(true) as HTMLElement;
        form.append(copy);
        date3(copy.querySelector('input')!);
        check(copy);
    });
    it('keeps the live display that follows a bare copied input', () => {
        const { row } = field('');
        const original = date3(row.querySelector('input')!) as Date3;
        const copy = original.input.cloneNode() as HTMLInputElement;
        original.input.after(copy);
        date3(copy);
        expect(original.display!.isConnected).toBe(true);
        expect(row.querySelectorAll('.date3__display').length).toBe(2);
    });
});
