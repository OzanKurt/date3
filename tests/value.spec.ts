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
    it('keeps the id on the original and focuses the display from its label', () => {
        const root = mount('<label for="x">X</label><label id="own"><input id="x"></label>');
        const [forLabel, wrapping] = root.querySelectorAll('label');
        const d = new Date3(root.querySelector('input')!);
        expect(document.getElementById('x')).toBe(d.input);
        expect(d.display!.id).toBe('x__display');
        expect(d.display!.getAttribute('aria-labelledby')).toBe('x__label own');
        forLabel!.click();
        expect(document.activeElement).toBe(d.display);
        d.display!.blur();
        wrapping!.click();
        expect(document.activeElement).toBe(d.display);
        d.destroy();
        expect(document.getElementById('x')).toBe(d.input);
        expect(forLabel!.hasAttribute('id')).toBe(false);
        expect(wrapping!.id).toBe('own');
        expect(d.display!.isConnected).toBe(false);
    });
    it('follows a jQuery .val() write and fires change handlers bound by id', () => {
        mount('<input id="x">');
        const d = new Date3(document.getElementById('x') as HTMLInputElement, { format: 'DD.MM.YYYY' });
        $('#x').val('17.03.2026');
        expect(d.display!.value).toBe('17.03.2026');
        expect(d.getDate()?.getDate()).toBe(17);
        const fn = vi.fn();
        $('#x').on('change', fn);
        d.setDate(new Date(2026, 2, 18));
        expect(fn).toHaveBeenCalledTimes(1);
        expect($('#x').val()).toBe('18.03.2026');
    });
    it('removes the value hook on destroy', () => {
        const el = mount('<input>').querySelector('input')!;
        const d = new Date3(el);
        expect(Object.getOwnPropertyDescriptor(el, 'value')).toBeDefined();
        d.destroy();
        expect(Object.getOwnPropertyDescriptor(el, 'value')).toBeUndefined();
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

describe('fix round 1', () => {
    it('runs in Europe/Berlin', () => {
        expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(-120);
    });
    it('keeps an invalid typed value through setOptions and a disabled toggle', async () => {
        const el = mount('<input value="01.02.2026">').querySelector('input')!;
        const d = new Date3(el);
        typeText(d.display!, 'junk'); blur(d.display!);
        d.setOptions({ minuteStep: 5 });
        expect([el.value, d.display!.value, d.display!.validationMessage]).toEqual(['01.02.2026', 'junk', MESSAGES.en.invalid]);
        el.disabled = true; await Promise.resolve();
        el.disabled = false; await Promise.resolve();
        expect(d.display!.validationMessage).toBe(MESSAGES.en.invalid);
    });
    it('keeps an invalid server value through setOptions without writing', () => {
        const el = mount('<input value="junk">').querySelector('input')!;
        const d = new Date3(el);
        const writes = vi.fn(); el.addEventListener('input', writes); el.addEventListener('change', writes);
        d.setOptions({ format: 'DD-MM-YYYY' });
        expect([el.value, d.display!.value, d.display!.validationMessage]).toEqual(['junk', 'junk', MESSAGES.en.invalid]);
        expect(writes).not.toHaveBeenCalled();
    });
    it('dispatches input and change on the original once each per own write', () => {
        const el = mount('<input>').querySelector('input')!;
        const d = new Date3(el);
        const input = vi.fn(); const change = vi.fn();
        el.addEventListener('input', input); el.addEventListener('change', change);
        d.setDate(new Date(2026, 0, 2));
        expect([input.mock.calls.length, change.mock.calls.length]).toEqual([1, 1]);
    });
    it('chains to an own value property and puts it back on destroy', () => {
        const el = mount('<input>').querySelector('input')!;
        const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
        const seen = vi.fn();
        const own: PropertyDescriptor = {
            configurable: true,
            enumerable: false,
            get() { return native.get!.call(this); },
            set(v: string) { seen(v); native.set!.call(this, v); },
        };
        Object.defineProperty(el, 'value', own);
        const d = new Date3(el);
        el.value = '02.01.2026';
        expect(seen).toHaveBeenLastCalledWith('02.01.2026');
        expect(d.display!.value).toBe('02.01.2026');
        d.destroy();
        expect(Object.getOwnPropertyDescriptor(el, 'value')).toEqual({ ...own });
    });
    it('fails a required empty form through the display, not the hidden original', () => {
        const form = mount('<form><input name="d" required></form>') as HTMLFormElement;
        const el = form.querySelector('input')!;
        const d = new Date3(el);
        expect(form.checkValidity()).toBe(false);
        expect(el.validationMessage).toBe('');
        expect(d.display!.validationMessage).toBe(MESSAGES.en.required);
    });
    it('reads native values with seconds and fractions', () => {
        const root = mount('<input type="time" value="10:30:00"><input type="datetime-local" value="2026-03-15T10:30:00.123">');
        const [t, dt] = root.querySelectorAll('input');
        const a = new Date3(t!, { mode: 'time', native: 'always' });
        const b = new Date3(dt!, { mode: 'datetime', native: 'always' });
        expect([a.getDate()?.getHours(), a.getDate()?.getMinutes(), a.display!.value]).toEqual([10, 30, '10:30']);
        expect([b.getDate()?.getDate(), b.getDate()?.getMinutes(), b.display!.value]).toEqual([15, 30, '15.03.2026 10:30']);
    });
});

describe('fix round 2', () => {
    it('restores the server value on form reset', async () => {
        const form = mount('<form><input name="d" value="01.02.2026"></form>') as HTMLFormElement;
        const el = form.querySelector('input')!;
        const d = new Date3(el);
        d.setDate(new Date(2026, 4, 6));
        form.reset();
        await new Promise((r) => setTimeout(r));
        expect([el.value, d.display!.value, d.getDate()?.getMonth()]).toEqual(['01.02.2026', '01.02.2026', 1]);
        d.destroy();
        expect([el.defaultValue, el.value]).toEqual(['01.02.2026', '01.02.2026']);
    });
    it('accepts pending typed text once setOptions loosens min', () => {
        const el = mount('<input>').querySelector('input')!;
        const d = new Date3(el, { min: '2026-01-10' });
        typeText(d.display!, '05.01.2026'); blur(d.display!);
        expect(d.display!.validationMessage).not.toBe('');
        d.setOptions({ min: '2026-01-01' });
        expect([el.value, d.display!.validationMessage, d.getDate()?.getDate()]).toEqual(['05.01.2026', '', 5]);
    });
    it('reads a pending server value once setOptions changes the format', () => {
        const el = mount('<input value="05-01-2026">').querySelector('input')!;
        const d = new Date3(el);
        expect(d.display!.validationMessage).toBe(MESSAGES.en.invalid);
        d.setOptions({ format: 'DD-MM-YYYY' });
        expect([el.value, d.display!.value, d.display!.validationMessage]).toEqual(['05-01-2026', '05-01-2026', '']);
    });
});

describe('fix round 3', () => {
    const tick = () => new Promise((r) => setTimeout(r));
    it('keeps the picked value when a listener cancels the reset', async () => {
        const form = mount('<form><input name="d" value="01.02.2026"></form>') as HTMLFormElement;
        const el = form.querySelector('input')!;
        const d = new Date3(el);
        d.setDate(new Date(2026, 4, 6));
        const change = vi.fn(); d.on('change', change);
        form.addEventListener('reset', (e) => e.preventDefault());
        form.reset();
        await tick();
        expect([el.value, d.display!.value]).toEqual(['06.05.2026', '06.05.2026']);
        expect(change).not.toHaveBeenCalled();
    });
    it('restores a hidden endInput on reset and destroy', async () => {
        const form = mount('<form><input name="start" value="01.02.2026"><input type="hidden" name="end" value="03.02.2026"></form>') as HTMLFormElement;
        const [s, e] = form.querySelectorAll('input');
        const d = new Date3(s!, { mode: 'range', endInput: e! });
        d.setRange(new Date(2026, 4, 6), new Date(2026, 4, 8));
        expect(e!.value).toBe('08.05.2026');
        form.reset();
        await tick();
        expect([s!.value, e!.value, d.display!.value]).toEqual(['01.02.2026', '03.02.2026', '01.02.2026 - 03.02.2026']);
        d.setRange(new Date(2026, 4, 6), new Date(2026, 4, 8));
        d.destroy();
        // A type="hidden" end input's value is its value attribute: keeping the picked value wins over the default.
        expect([s!.defaultValue, s!.value, e!.value]).toEqual(['01.02.2026', '06.05.2026', '08.05.2026']);
    });
    it('re-checks pending typed text quietly and ignores a half-typed correction', () => {
        const el = mount('<input>').querySelector('input')!;
        const d = new Date3(el, { min: '2026-01-10' });
        const invalid = vi.fn(); d.on('invalid', invalid);
        typeText(d.display!, '05.01.2026'); blur(d.display!);
        typeText(d.display!, '07.01.20');
        d.setOptions({ min: '2026-01-08' });
        expect(invalid).toHaveBeenCalledTimes(1);
        expect(d.display!.validationMessage).toBe(MESSAGES.en.min.replace('{date}', '08.01.2026'));
        blur(d.display!);
        expect(invalid).toHaveBeenCalledTimes(2);
        expect(invalid).toHaveBeenLastCalledWith(expect.objectContaining({ text: '07.01.20' }));
    });
});

describe('final review', () => {
    it('reads space-separated ISO datetimes such as a Laravel model date', () => {
        const root = mount('<input value="2026-03-15 00:00:00"><input value="2026-03-15 10:30">');
        const [a, b] = root.querySelectorAll('input');
        const d = new Date3(a!);
        const t = new Date3(b!, { mode: 'datetime' });
        expect([d.display!.value, d.display!.validationMessage]).toEqual(['15.03.2026', '']);
        expect([t.display!.value, t.display!.validationMessage]).toEqual(['15.03.2026 10:30', '']);
        expect(d.input.value).toBe('2026-03-15 00:00:00');
    });
    it('does not read a time typed into a date field or a date into a time field', () => {
        const root = mount('<input><input>');
        const [a, b] = root.querySelectorAll('input');
        const d = new Date3(a!);
        const t = new Date3(b!, { mode: 'time' });
        typeText(d.display!, '10:30'); blur(d.display!);
        typeText(t.display!, '2026-03-15'); blur(t.display!);
        expect([d.input.value, d.display!.validationMessage]).toEqual(['', MESSAGES.en.invalid]);
        expect([t.input.value, t.display!.validationMessage]).toEqual(['', MESSAGES.en.invalid]);
    });
    it('takes min and max from a native input when the options set none', () => {
        const root = mount('<input type="date" min="2026-01-10" max="2026-01-20"><input type="date" min="2026-01-10">');
        const [a, b] = root.querySelectorAll('input');
        const d = new Date3(a!, { native: 'always' });
        const o = new Date3(b!, { native: 'always', min: '2026-01-01' });
        d.setDate('2026-01-05');
        expect(d.display!.validationMessage).toBe(MESSAGES.en.min.replace('{date}', '10.01.2026'));
        d.setDate('2026-01-25');
        expect(d.display!.validationMessage).toBe(MESSAGES.en.max.replace('{date}', '20.01.2026'));
        o.setDate('2026-01-05');
        expect(o.display!.validationMessage).toBe('');
    });
    it('parse() writes nothing and returns null for bad text', () => {
        const el = mount('<input value="01.03.2026">').querySelector('input')!;
        const d = new Date3(el, { submitFormat: 'YYYY-MM-DD' });
        const change = vi.fn(); d.on('change', change);
        expect(d.parse('nonsense')).toBeNull();
        expect(d.parse('2026-03-15')?.getDate()).toBe(15);
        expect(d.parse('15.03.2026')?.getMonth()).toBe(2);
        expect([el.value, d.display!.value, change.mock.calls.length]).toEqual(['01.03.2026', '01.03.2026', 0]);
    });
});
