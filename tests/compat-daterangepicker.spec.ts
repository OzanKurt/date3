import { afterEach, describe, expect, it, vi } from 'vitest';
import $ from 'jquery';
import { Date3 } from '../src';
import { daterangepicker, install } from '../src/compat/daterangepicker';
import { blur, click, mount, typeText } from './helpers';

install($);
// The plugin is added at runtime; jQuery's types do not know it.
const q = (selector: string): any => $(selector);
const el = <T extends HTMLElement = HTMLInputElement>(selector: string) => document.querySelector<T>(selector)!;
const day = (iso: string) => click(`.date3__day[data-date="${iso}"]`);

afterEach(() => {
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
    $(document).off();
});

describe('daterangepicker compat', () => {
    it('keeps the classic apply recipe working', () => {
        mount('<input id="r" name="r">');
        q('#r').daterangepicker({ autoUpdateInput: false, locale: { format: 'DD/MM/YYYY', cancelLabel: 'Clear' } });
        q('#r').on('apply.daterangepicker', function (this: HTMLElement, _e: unknown, picker: any) {
            $(this).val(picker.startDate.format('DD/MM/YYYY') + ' - ' + picker.endDate.format('DD/MM/YYYY'));
        });
        const p = q('#r').data('daterangepicker');
        p.setStartDate('01/03/2026');
        p.setEndDate('05/03/2026');
        q('#r').trigger('apply.daterangepicker', p);
        expect(q('#r').val()).toBe('01/03/2026 - 05/03/2026');
    });

    it('leaves a blank field blank until the page writes it, and keeps the page text after close and blur', () => {
        mount('<input id="r" name="r" required>');
        const seen: unknown[] = [];
        q('#r').daterangepicker({ autoUpdateInput: false, startDate: '2026-03-10', endDate: '2026-03-10', locale: { format: 'YYYY-MM-DD' } });
        const shown = () => el('#r__display');
        expect([q('#r').val(), shown().value, shown().validity.customError]).toEqual(['', '', true]);
        q('#r').on('apply.daterangepicker', function (this: HTMLElement, _e: unknown, picker: any) {
            seen.push(picker, q('#r').val());
            $(this).val(`from ${picker.startDate.format()} to ${picker.endDate.format('YYYY-MM-DD HH:mm')}`);
        });
        shown().focus();
        day('2026-03-02');
        day('2026-03-05');
        expect([q('#r').val(), shown().value]).toEqual(['', '']);
        click('.date3__apply');
        expect(seen).toEqual([q('#r').data('daterangepicker'), '']);
        blur(shown());
        const text = 'from 2026-03-02 to 2026-03-05 23:59';
        expect([q('#r').val(), shown().value, shown().validity.valid]).toEqual([text, text, true]);
        q('#r').val('');
        expect(q('#r').data('daterangepicker').startDate.format()).toBe('2026-03-02');
        typeText(shown(), 'typed');
        blur(shown());
        expect(q('#r').val()).toBe('typed');
    });

    it('writes the input and calls the callback with a preset label', () => {
        mount('<input id="r">');
        const cb = vi.fn();
        q('#r').daterangepicker({ ranges: { Today: [new Date(2026, 2, 15), new Date(2026, 2, 15)] }, locale: { format: 'YYYY-MM-DD' } }, cb);
        q('#r').data('daterangepicker').element.focus();
        click('[data-range="Today"]');
        expect(q('#r').val()).toBe('2026-03-15 - 2026-03-15');
        expect(cb.mock.calls[0]![2]).toBe('Today');
        expect(cb.mock.calls[0]![0].format('YYYY')).toBe('2026');
    });

    it('takes the dates from the input and does not overwrite text it cannot read', () => {
        mount('<input id="a" value="01/03/2026 - 05/03/2026"><input id="b" value="last week"><input id="c">');
        const format = { locale: { format: 'DD/MM/YYYY', separator: ' - ' } };
        q('#a, #b, #c').daterangepicker({ ...format });
        expect(q('#a').data('daterangepicker').endDate.format('YYYY-MM-DD')).toBe('2026-03-05');
        expect(q('#b').val()).toBe('last week');
        expect(q('#c').val()).toMatch(/^\d\d\/\d\d\/\d{4} - /);
        q('#a').data('daterangepicker').setStartDate('10/03/2026');
        expect(q('#a').val()).toBe('10/03/2026 - 10/03/2026');
    });

    it('maps singleDatePicker, minDate, maxDate and separator', () => {
        mount('<input id="s"><input id="t">');
        const cb = vi.fn();
        q('#s').daterangepicker({ singleDatePicker: true, minDate: '2026-01-01', maxDate: new Date(2026, 11, 31), startDate: '2026-03-01', locale: { format: 'YYYY-MM-DD' } }, cb);
        const inst = Date3.get(el('#s'))!;
        expect(inst.options.mode).toBe('date');
        expect([new Date(2025, 11, 31), new Date(2027, 0, 1)].map((d) => inst.isDisabled(d))).toEqual([true, true]);
        inst.open();
        expect(document.querySelector('.date3__footer')).toBeNull();
        day('2026-03-04');
        expect([q('#s').val(), cb.mock.calls.length, cb.mock.calls[0]![1].format('DD HH')]).toEqual(['2026-03-04', 1, '04 23']);
        q('#t').daterangepicker({ startDate: '2026-03-01', endDate: '2026-03-02', locale: { format: 'YYYY-MM-DD', separator: ' / ', applyLabel: 'Go' } });
        expect(q('#t').val()).toBe('2026-03-01 / 2026-03-02');
        Date3.get(el('#t'))!.open();
        expect(el('.date3__apply').textContent).toBe('Go');
    });

    it('fires show, hide and cancel events and removes cleanly', () => {
        mount('<input id="r">');
        const seen: string[] = [];
        q('#r')
            .daterangepicker({ autoApply: false })
            .on('show.daterangepicker hide.daterangepicker cancel.daterangepicker', (e: any) => seen.push(e.type));
        Date3.get(el('#r'))!.open();
        click('.date3__cancel');
        expect(seen).toEqual(['show', 'cancel', 'hide']);
        q('#r').data('daterangepicker').remove();
        expect(Date3.get(el('#r'))).toBeUndefined();
        expect(q('#r').data('daterangepicker')).toBeUndefined();
    });

    it('works without jQuery on a button, and honours opens, drops and parentEl', () => {
        mount('<div id="p"><button type="button" id="b">pick</button></div>');
        const cb = vi.fn();
        const p = daterangepicker('#b', { opens: 'left', drops: 'up', parentEl: '#p', ranges: { X: ['01/02/2026', '01/03/2026'] } }, cb);
        el<HTMLElement>('#b').click();
        const popup = el<HTMLElement>('#p > .date3__popup');
        expect([popup.style.top, popup.style.bottom !== 'auto', p.container !== null]).toEqual(['auto', true, true]);
        click('[data-range="X"]');
        expect(cb.mock.calls[0]![0].format('YYYY-MM-DD')).toBe('2026-01-02');
        p.remove();
        expect(document.querySelector('input')).toBeNull();
    });
});
