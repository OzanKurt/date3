import { afterEach, describe, expect, it, vi } from 'vitest';
import { Date3, MESSAGES } from '../src';
import { blur, key, mount, typeText } from './helpers';

afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('value model', () => {
    it('keeps the server value on the original input for every read path', () => {
        const form = mount('<form><input name="d" value="15-03-2026"><input type="date" name="n" value="2026-03-15"></form>') as HTMLFormElement;
        const [t, n] = form.querySelectorAll('input');
        new Date3(t!, { format: 'DD-MM-YYYY' });
        new Date3(n!, { format: 'DD.MM.YYYY', native: 'always' });
        expect(Date3.get(t!)!.display!.value).toBe('15-03-2026');
        expect(Date3.get(n!)!.display!.value).toBe('15.03.2026');
        expect(Object.fromEntries(new FormData(form))).toEqual({ d: '15-03-2026', n: '2026-03-15' });
        expect($(n!).val()).toBe('2026-03-15');
        expect($(form).serialize()).toBe('d=15-03-2026&n=2026-03-15');
    });
    it('moves the id to the display input so labels still work', () => {
        const root = mount('<label for="x">X</label><input id="x">');
        const d = new Date3(root.querySelector('input')!);
        expect(root.querySelector('label')!.control).toBe(d.display);
        d.destroy();
        expect(root.querySelector('#x')).toBe(d.input);
    });
    it('keeps an unparsable typed value and fires invalid', () => {
        const el = mount('<input>').querySelector('input')!;
        const d = new Date3(el);
        const spy = vi.fn(); d.on('invalid', spy);
        typeText(d.display!, '31.02.2026'); blur(d.display!);
        expect(d.display!.value).toBe('31.02.2026');
        expect(d.getDate()).toBeNull();
        expect(spy).toHaveBeenCalledWith(expect.objectContaining({ text: '31.02.2026' }));
        expect(d.display!.validationMessage).toBe(MESSAGES.en.invalid);
    });
    it('follows external writes to the original input', () => {
        const el = mount('<input>').querySelector('input')!;
        const d = new Date3(el, { format: 'DD.MM.YYYY' });
        el.value = '01.02.2026'; el.dispatchEvent(new Event('input', { bubbles: true }));
        expect(d.display!.value).toBe('01.02.2026');
        expect(d.getDate()?.getMonth()).toBe(1);
    });
    it('emits change and date3:change once per real change', () => {
        const el = mount('<input>').querySelector('input')!;
        const d = new Date3(el);
        const dom = vi.fn(); el.addEventListener('date3:change', dom);
        d.setDate(new Date(2026, 0, 2)); d.setDate(new Date(2026, 0, 2));
        expect(dom).toHaveBeenCalledTimes(1);
        expect(el.value).toBe('02.01.2026');
    });
    it('rejects dates outside min, max and disabled days', () => {
        const el = mount('<input>').querySelector('input')!;
        const d = new Date3(el, { min: '2026-01-10', disabledDaysOfWeek: [0] });
        typeText(d.display!, '05.01.2026'); blur(d.display!);
        expect(d.display!.validationMessage).toBe(MESSAGES.en.min.replace('{date}', '10.01.2026'));
        expect(d.isDisabled(new Date(2026, 0, 11))).toBe(true); // a Sunday
    });
    it('mirrors disabled and required and restores everything on destroy', async () => {
        const el = mount('<input type="date" required class="form-control">').querySelector('input')!;
        const d = new Date3(el, { native: 'always' });
        expect(d.display!.required && d.display!.classList.contains('form-control')).toBe(true);
        el.disabled = true;
        await Promise.resolve();
        expect(d.display!.disabled).toBe(true);
        d.destroy();
        expect([el.type, el.hidden, el.parentElement!.querySelectorAll('input').length]).toEqual(['date', false, 1]);
    });
    it('leaves native inputs alone on touch devices in auto mode', () => {
        vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener() {}, removeEventListener() {} }));
        const el = mount('<input type="date" value="2026-03-15">').querySelector('input')!;
        const d = new Date3(el);
        expect(d.display).toBeNull();
        expect(d.getDate()?.getDate()).toBe(15);
    });
    it('stores ranges joined by the separator or split into endInput', () => {
        const root = mount('<input id="a"><input id="b"><input id="c">');
        const [a, b, c] = root.querySelectorAll('input');
        const joined = new Date3(a!, { mode: 'range' });
        joined.setRange('2026-01-02', new Date(2026, 0, 5));
        expect(a!.value).toBe('02.01.2026 - 05.01.2026');
        typeText(joined.display!, '03.01.2026 - 01.01.2026'); blur(joined.display!);
        expect(joined.display!.validationMessage).toBe(MESSAGES.en.invalid);
        const split = new Date3(b!, { mode: 'range', endInput: c! });
        typeText(split.display!, '03.01.2026 - 04.01.2026'); key(split.display!, 'Enter');
        expect([b!.value, c!.value]).toEqual(['03.01.2026', '04.01.2026']);
        expect(split.getRange()[1]?.getDate()).toBe(4);
    });
});
