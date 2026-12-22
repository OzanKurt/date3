import { afterEach, describe, expect, it, vi } from 'vitest';
import $ from 'jquery';
import { Date3, date3 } from '../src';
import { install } from '../src/frameworks/jquery';
import { mount } from './helpers';

install($);
// The plugin is added at runtime; jQuery's types do not know it.
const q = (selector: string): any => $(selector);

afterEach(() => {
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
});

describe('date3()', () => {
    it('returns one instance or an array', () => {
        mount('<input class="a"><input class="b"><input class="b">');
        expect(date3('.a')).toBeInstanceOf(Date3);
        expect((date3('.b') as Date3[]).length).toBe(2);
    });
    it('takes an element or a list, skips non-inputs and passes options', () => {
        const root = mount('<div class="m"></div><input class="m" id="e"><textarea class="m"></textarea>');
        const one = date3(root.querySelectorAll('.m'), { format: 'YYYY' }) as Date3;
        expect(one.input.dataset.date3Type).toBe('text');
        expect(one.options.format).toBe('YYYY');
        expect(date3(one.input)).toBeInstanceOf(Date3);
        expect(date3('.none')).toEqual([]);
    });
    it('re-initialises through the display input, once per field', () => {
        mount('<input id="z" class="c">');
        const first = date3('#z') as Date3;
        expect(Date3.get(first.display!)).toBe(first);
        const second = date3('.c') as Date3;
        expect(second.input).toBe(first.input);
        expect(document.querySelectorAll('.date3__display').length).toBe(1);
        expect(Date3.get(first.input)).toBe(second);
        second.destroy();
        expect(Date3.get(second.display!)).toBeUndefined();
    });
});

describe('jQuery plugin', () => {
    it('creates, calls and reads', () => {
        mount('<input id="x">');
        expect(q('#x').date3({ format: 'YYYY/MM/DD' }).jquery).toBeDefined();
        q('#x').date3('setDate', new Date(2026, 0, 2));
        expect((q('#x').date3('getDate') as Date).getDate()).toBe(2);
        expect(q('#x').val()).toBe('2026/01/02');
        expect(q('#x__display').val()).toBe('2026/01/02');
    });
    it('applies methods to all, reads the first and returns the set', () => {
        mount('<input class="r"><input class="r">');
        const set = q('.r').date3({ mode: 'range' });
        expect(set.date3('setRange', new Date(2026, 0, 2), new Date(2026, 0, 3))).toBe(set);
        expect(set.date3('getRange')[1].getDate()).toBe(3);
        const els = set.toArray() as HTMLInputElement[];
        expect(els.map((el) => el.value)).toEqual(['02.01.2026 - 03.01.2026', '02.01.2026 - 03.01.2026']);
        expect(set.date3('instance')).toBe(Date3.get(els[0]!));
        expect(set.date3('destroy')).toBe(set);
        expect(els.map((el) => Date3.get(el))).toEqual([undefined, undefined]);
    });
    it('calls open, close and setOptions once per field, though original and display both match', () => {
        mount('<input class="o" value="02.01.2026">');
        q('.o').date3();
        const set = q('.o');
        expect(set.length).toBe(2);
        const inst = set.date3('instance') as Date3;
        const spies = (['open', 'close', 'setOptions'] as const).map((name) => vi.spyOn(Date3.prototype, name));
        expect(set.date3('open')).toBe(set);
        expect(document.querySelector('[data-date]')).not.toBeNull();
        set.date3('close');
        expect(document.querySelector('[data-date]')).toBeNull();
        set.date3('setOptions', { format: 'YYYY' });
        expect(inst.display!.value).toBe('2026');
        expect(spies.map((s) => s.mock.calls.length)).toEqual([1, 1, 1]);
        vi.restoreAllMocks();
    });
    it('throws a clear error before init and for an unknown method', () => {
        mount('<input id="y">');
        expect(() => q('#y').date3('open')).toThrow('date3: "open" called on an element without date3; call .date3(options) first.');
        expect(() => q('#y').date3('opne')).toThrow('unknown method "opne"');
        expect(q('#y').date3('instance')).toBeUndefined();
    });
});
