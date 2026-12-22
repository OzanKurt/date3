import { afterEach, describe, expect, it, vi } from 'vitest';
import $ from 'jquery';
import { Date3 } from '../src';
import { datetimepicker, install } from '../src/compat/datetimepicker';
import { click, mount } from './helpers';

install($);
// The plugin is added at runtime; jQuery's types do not know it.
const q = (selector: string): any => $(selector);
const el = <T extends HTMLElement = HTMLInputElement>(selector: string) => document.querySelector<T>(selector)!;
const inst = (selector: string) => Date3.get(el(selector))!;

afterEach(() => {
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
    $(document).off();
    vi.useRealTimers();
});

describe('datetimepicker compat', () => {
    it('runs the tardis v3 call unchanged', () => {
        mount('<input id="t" value="15-03-2026">');
        q('#t').datetimepicker({ pickTime: false, icons: { time: 'fa fa-clock-o', date: 'fa fa-calendar', up: 'fa fa-arrow-up', down: 'fa fa-arrow-down' }, format: 'DD-MM-YYYY', maxDate: new Date(2026, 11, 31) });
        expect([inst('#t').options.mode, inst('#t').getDate()?.getDate(), q('#t').val()]).toEqual(['date', 15, '15-03-2026']);
    });

    it('takes the mode from the switches and the format, and posts the old default formats', () => {
        mount('<input id="a"><input id="b"><input id="c"><input id="d"><input id="e">');
        q('#a').datetimepicker();
        q('#b').datetimepicker({ pickDate: false });
        q('#c').datetimepicker({ pickTime: false });
        q('#d').datetimepicker({ format: 'LT' });
        q('#e').datetimepicker({ format: 'DD.MM.YYYY', stepping: 15, sideBySide: true });
        expect(['#a', '#b', '#c', '#d', '#e'].map((s) => [inst(s).options.mode, inst(s).options.format])).toEqual([
            ['datetime', 'MM/DD/YYYY h:mm A'],
            ['time', 'h:mm A'],
            ['date', 'MM/DD/YYYY'],
            ['time', 'h:mm A'],
            ['date', 'DD.MM.YYYY'],
        ]);
        expect(inst('#e').options.minuteStep).toBe(15);
    });

    it('fires dp.change with moment-like date and oldDate', () => {
        mount('<input id="t">');
        const fn = vi.fn();
        q('#t').datetimepicker({ format: 'DD.MM.YYYY HH:mm' }).on('dp.change', (e: any) => fn(e.date && e.date.format('HH:mm'), e.oldDate && e.oldDate.format('HH:mm')));
        const api = q('#t').data('DateTimePicker');
        api.date(new Date(2026, 0, 1, 12, 30));
        expect(fn).toHaveBeenLastCalledWith('12:30', null);
        q('#t').val('02.01.2026 08:15');
        expect(fn).toHaveBeenLastCalledWith('08:15', '12:30');
        api.date(null);
        expect(fn).toHaveBeenLastCalledWith(false, '08:15');
        expect([api.date(), q('#t').val()]).toEqual([null, '']);
    });

    it('reads and sets dates, min and max through the data API', () => {
        mount('<input id="t">');
        const api = q('#t').datetimepicker({ format: 'DD.MM.YYYY', defaultDate: '20.01.2026' }).data('DateTimePicker');
        expect([q('#t').val(), api.getDate().format(), api.minDate()]).toEqual(['20.01.2026', '20.01.2026', false]);
        api.minDate('10.01.2026').maxDate(new Date(2026, 0, 25));
        expect([inst('#t').isDisabled(new Date(2026, 0, 9)), inst('#t').isDisabled(new Date(2026, 0, 26))]).toEqual([true, true]);
        expect([api.minDate().format(), api.maxDate().format()]).toEqual(['10.01.2026', '25.01.2026']);
        api.minDate(false);
        api.setDate('05.01.2026');
        expect([api.minDate(), q('#t').val(), inst('#t').isDisabled(new Date(2026, 0, 9))]).toEqual([false, '05.01.2026', false]);
    });

    it('fills now on every open of an empty field unless useCurrent is off', () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 4, 6, 10, 37));
        mount('<input id="a"><input id="b">');
        q('#a').datetimepicker({ format: 'DD.MM.YYYY HH:mm', minuteStepping: 15 });
        q('#b').datetimepicker({ format: 'DD.MM.YYYY', useCurrent: false });
        const a = q('#a').data('DateTimePicker');
        a.show();
        expect([q('#a').val(), el('.date3__col [aria-selected="true"]').textContent]).toEqual(['06.05.2026 10:30', '10']);
        a.hide();
        a.date(null);
        a.show();
        expect(q('#a').val()).toBe('06.05.2026 10:30');
        a.hide();
        q('#b').data('DateTimePicker').show();
        expect(q('#b').val()).toBe('');
    });

    it('anchors a wrapper to its first input, opens from the addon and fires show and hide', () => {
        mount('<div class="input-group date" id="w"><input id="t"><span class="input-group-addon">x</span></div><div id="p"></div>');
        const seen: string[] = [];
        q('#w').datetimepicker({ format: 'YYYY-MM-DD', widgetParent: '#p', useCurrent: false });
        q('#w').on('dp.show', () => seen.push('show')).on('dp.hide', () => seen.push('hide'));
        click('.input-group-addon');
        expect(el<HTMLElement>('.date3__popup').parentElement!.id).toBe('p');
        expect(document.querySelector('.date3__today, .date3__clear')).toBeNull();
        click('.date3__day[data-date$="-15"]');
        expect([seen, /-15$/.test(q('#t').val())]).toEqual([['show', 'hide'], true]);
        q('#w').data('DateTimePicker').destroy();
        expect([Date3.get(el('#t')), q('#w').data('DateTimePicker'), el('#t').type]).toEqual([undefined, undefined, 'text']);
    });

    it('rounds now to the nearest step for the v3 option name', () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 4, 6, 10, 38));
        mount('<input id="a"><input id="b">');
        q('#a').datetimepicker({ format: 'HH:mm', minuteStepping: 15 }).data('DateTimePicker').show();
        q('#b').datetimepicker({ format: 'HH:mm', stepping: 15 }).data('DateTimePicker').show();
        expect([q('#a').val(), q('#b').val()]).toEqual(['10:45', '10:30']);
    });

    it('keeps a time rounded up past midnight on 2000-01-01', () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 4, 6, 23, 55));
        mount('<input id="a">');
        q('#a').datetimepicker({ format: 'HH:mm', minuteStepping: 10 }).data('DateTimePicker').show();
        const d = inst('#a').getDate()!;
        expect([q('#a').val(), d.getFullYear(), d.getMonth(), d.getDate()]).toEqual(['00:00', 2000, 0, 1]);
    });

    it('calls a named method and throws on an unknown one', () => {
        mount('<input id="t">');
        q('#t').datetimepicker({ format: 'YYYY-MM-DD', useCurrent: false });
        expect(q('#t').datetimepicker('date', '2026-03-02').datetimepicker('date').format()).toBe('2026-03-02');
        expect(() => q('#t').datetimepicker('toggle')).toThrow('unknown datetimepicker method "toggle"');
    });

    it('keeps the instance on a second call and works without jQuery', () => {
        mount('<input id="t" class="dp" data-date-format="DD/MM/YYYY">');
        const api = datetimepicker('#t', { useCurrent: false });
        const first = inst('#t');
        q('.dp').datetimepicker({ format: 'YYYY' });
        expect([inst('#t'), first.options.format]).toEqual([first, 'DD/MM/YYYY']);
        const fn = vi.fn();
        q('#t').on('dp.change', fn);
        api.date('02/03/2026');
        expect(fn).toHaveBeenCalledTimes(1);
    });
});
