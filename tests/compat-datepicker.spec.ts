import { afterEach, describe, expect, it, vi } from 'vitest';
import $ from 'jquery';
import { Date3 } from '../src';
import { bootstrapFormat, datepicker, install } from '../src/compat/datepicker';
import { dateObject, momentFormat, toDate } from '../src/compat/shared';
import { mount } from './helpers';

install($);
// The plugin is added at runtime; jQuery's types do not know it.
const q = (selector: string): any => $(selector);
const el = <T extends HTMLElement = HTMLInputElement>(selector: string) => document.querySelector<T>(selector)!;

afterEach(() => {
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
    $(document).off();
});

describe('bootstrap-datepicker compat', () => {
    it('translates bootstrap-datepicker formats', () => {
        expect(bootstrapFormat('dd-mm-yyyy')).toBe('DD-MM-YYYY');
        expect(bootstrapFormat('D, d M yy')).toBe('ddd, D MMM YY');
        expect(bootstrapFormat('DD d MM')).toBe('dddd D MMMM');
        expect(bootstrapFormat('d at m')).toBe('D [at] M');
    });
    it('keeps the old posted value and options working', () => {
        mount('<form><input id="d" name="d"></form>');
        q('#d').datepicker({ format: 'dd-mm-yyyy', startDate: '01-03-2026', daysOfWeekDisabled: [0] });
        q('#d').datepicker('setDate', new Date(2026, 2, 16));
        expect(q('#d').val()).toBe('16-03-2026');
        expect(el('[name=d]').value).toBe('16-03-2026');
        expect(Date3.get(el('#d'))!.isDisabled(new Date(2026, 2, 15))).toBe(true);
    });
    it('fires changeDate with a date and format()', () => {
        mount('<input id="d">');
        const fn = vi.fn();
        q('#d').datepicker({ format: 'dd.mm.yyyy' }).on('changeDate', (e: any) => fn(e.date, e.format(), e.format('yyyy')));
        q('#d').datepicker('setDate', new Date(2026, 2, 16));
        expect(fn).toHaveBeenCalledExactlyOnceWith(new Date(2026, 2, 16), '16.03.2026', '2026');
    });
    it('reaches handlers bound after init, once when delegated, and reports a clear', () => {
        mount('<input id="d">');
        q('#d').datepicker();
        const direct = vi.fn();
        const delegated = vi.fn();
        const cleared = vi.fn();
        q('#d').on('changeDate', direct).on('clearDate', cleared);
        $(document).on('changeDate', '#d', delegated);
        q('#d').datepicker('setDate', new Date(2026, 2, 16));
        expect(q('#d').val()).toBe('03/16/2026');
        expect([direct.mock.calls.length, delegated.mock.calls.length, cleared.mock.calls.length]).toEqual([1, 1, 0]);
        q('#d').datepicker('setDate', null);
        expect(cleared).toHaveBeenCalledTimes(1);
        expect(direct.mock.calls[1]![0].date).toBeNull();
    });
    it('supports getDate, update, show, hide and destroy', () => {
        mount('<input id="d" name="d" value="16.03.2026">');
        const shown = vi.fn();
        const hidden = vi.fn();
        q('#d').datepicker({ format: 'dd.mm.yyyy' }).on('show', shown).on('hide', hidden);
        expect(q('#d').datepicker('getDate').getDate()).toBe(16);
        q('#d').val('17.03.2026').datepicker('update');
        expect(q('#d').datepicker('getDate').getDate()).toBe(17);
        expect(el('[name=d]').value).toBe('17.03.2026');
        q('#d').datepicker('show');
        expect(document.querySelector('.date3__popup')).not.toBeNull();
        q('#d').datepicker('hide');
        expect([shown.mock.calls.length, hidden.mock.calls.length]).toEqual([1, 1]);
        q('#d').datepicker('destroy');
        expect(Date3.get(el('#d'))).toBeUndefined();
    });
    it('update reads a value written to the original, even firing no native change', () => {
        mount('<input id="d" name="d" value="16.03.2026">');
        q('#d').datepicker({ format: 'dd.mm.yyyy' });
        const changed = vi.fn();
        q('[name=d]').on('change', changed).val('18.03.2026').datepicker('update');
        expect(q('#d').val()).toBe('18.03.2026');
        q('#d').datepicker('update');
        expect(changed).not.toHaveBeenCalled();
        q('#d').datepicker('update', '19.03.2026');
        expect(q('#d').val()).toBe('19.03.2026');
    });
    it('takes page-wide defaults under data-date-format and the call options', () => {
        const plugin = ($.fn as any).datepicker;
        expect(plugin.defaults).toEqual({});
        plugin.defaults.format = 'dd/mm/yyyy';
        try {
            mount('<input id="a"><input id="b"><input id="c" data-date-format="yyyy">');
            q('#a').datepicker().datepicker('setDate', new Date(2026, 2, 16));
            q('#b').datepicker({ format: 'dd-mm-yyyy' }).datepicker('setDate', new Date(2026, 2, 16));
            q('#c').datepicker('setDate', new Date(2026, 2, 16));
            expect([q('#a').val(), q('#b').val(), q('#c').val()]).toEqual(['16/03/2026', '16-03-2026', '2026']);
        } finally {
            plugin.defaults = {};
        }
    });
    it('moves the limits and takes data-date-format', () => {
        mount('<input id="d" data-date-format="yyyy-mm-dd">');
        q('#d').datepicker({ datesDisabled: '2026-03-10' }).datepicker('setStartDate', '2026-03-05').datepicker('setEndDate', new Date(2026, 2, 20));
        const d = Date3.get(el('#d'))!;
        expect([4, 5, 10, 20, 21].map((n) => d.isDisabled(new Date(2026, 2, n)))).toEqual([true, false, true, false, true]);
        q('#d').datepicker('setStartDate', -Infinity);
        expect(d.isDisabled(new Date(2026, 2, 4))).toBe(false);
    });
    it('shows the footer buttons only when asked, and can drop the today highlight', () => {
        mount('<input id="a"><input id="b">');
        q('#a').datepicker({ todayHighlight: false }).datepicker('show');
        expect(document.querySelector('.date3__footer')).toBeNull();
        expect(el('.date3__popup').classList.contains('no-today-highlight')).toBe(true);
        q('#a').datepicker('hide');
        q('#b').datepicker({ todayBtn: true, clearBtn: true }).datepicker('show');
        expect(document.querySelectorAll('.date3__today, .date3__clear').length).toBe(2);
    });
    it('uses the first input inside a wrapper target and opens from the addon', () => {
        mount('<div class="input-group date" id="w"><input name="x"><span class="input-group-addon"></span></div>');
        const fn = vi.fn();
        q('#w').datepicker({ format: 'yyyy-mm-dd', container: '#w' }).on('changeDate', fn).datepicker('setDate', new Date(2026, 0, 1));
        expect(q('#w input[name=x]').val()).toBe('2026-01-01');
        expect(fn).toHaveBeenCalledTimes(1);
        el<HTMLElement>('.input-group-addon').click();
        expect(document.querySelector('.date3__popup')).not.toBeNull();
        el<HTMLElement>('.date3__day[data-date="2026-01-02"]').click();
        expect(el('[name=x]').value).toBe('2026-01-02');
        expect(document.querySelector('.date3__popup')).toBeNull();
    });
    it('gives a target without an input a hidden proxy, removed on destroy', () => {
        mount('<div><button type="button" id="b">pick</button></div>');
        const fn = vi.fn();
        datepicker(el('#b'), {});
        q('#b').on('changeDate', fn);
        el<HTMLElement>('#b').click();
        expect(document.querySelector('.date3__popup')).not.toBeNull();
        datepicker(el('#b'), 'setDate', new Date(2026, 0, 1));
        expect(fn).toHaveBeenCalledTimes(1);
        datepicker(el('#b'), 'destroy');
        expect(document.querySelector('input')).toBeNull();
        el<HTMLElement>('#b').click();
        expect(document.querySelector('.date3__popup')).toBeNull();
    });
});

describe('shared compat helpers', () => {
    it('returns a moment-like object with or without moment', () => {
        const d = new Date(2026, 0, 2);
        const plain = dateObject(d, 'DD.MM.YYYY', 'en')!;
        expect([plain.format(), plain.format('Do YYYY'), plain.valueOf(), plain.clone().toDate(), plain.isValid()]).toEqual(['02.01.2026', '2 2026', d.getTime(), d, true]);
        expect(dateObject(null, 'YYYY', 'en')).toBeNull();
        const moment = vi.fn(() => 'real');
        (window as any).moment = moment;
        expect(dateObject(d, 'YYYY', 'en')).toBe('real');
        delete (window as any).moment;
    });
    it('reads dates, moment-likes, numbers and ISO strings', () => {
        const d = new Date(2026, 0, 2);
        for (const v of [d, { toDate: () => d }, d.getTime(), '2026-01-02', '2026-01-02 00:00:00.000', d.toISOString()]) expect(toDate(v)).toEqual(d);
        for (const v of [null, '', 'nope', new Date(NaN), -Infinity]) expect(toDate(v)).toBeNull();
    });
    it('maps moment formats', () => {
        expect(momentFormat('Do dd, L LT [L]')).toBe('D ddd, MM/DD/YYYY h:mm A [L]');
    });
});
