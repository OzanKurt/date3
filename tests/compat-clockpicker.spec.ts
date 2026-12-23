import { afterEach, describe, expect, it, vi } from 'vitest';
import $ from 'jquery';
import { Date3 } from '../src';
import { clockpicker, install } from '../src/compat/clockpicker';
import { click, key, mount } from './helpers';

install($);
// The plugin is added at runtime; jQuery's types do not know it.
const q = (selector: string): any => $(selector);
const el = <T extends HTMLElement = HTMLInputElement>(selector: string) => document.querySelector<T>(selector)!;
const inst = (selector: string) => Date3.get(el(selector))!;
const tick = (value: number) => click(`.date3__tick[data-value="${value}"]`);
const popup = () => document.querySelector('.date3__popup');

afterEach(() => {
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
    $(document).off();
    vi.useRealTimers();
});

describe('clockpicker compat', () => {
    it('is a 24-hour dial by default and 12-hour on request', () => {
        mount('<input id="c"><input id="d" value="01:30PM">');
        q('#c').clockpicker({ autoclose: true });
        q('#d').clockpicker({ twelvehour: true });
        expect([inst('#c').options.format, inst('#c').options.timeUi, inst('#c').options.mode, inst('#d').options.format]).toEqual(['HH:mm', 'dial', 'time', 'hh:mmA']);
        expect([inst('#d').getDate()?.getHours(), q('#d').val()]).toEqual([13, '01:30PM']);
    });

    it('fires change on the input and removes', () => {
        mount('<input id="c">');
        const fn = vi.fn();
        q('#c').clockpicker({}).on('change', fn);
        inst('#c').setDate(new Date(2026, 0, 1, 7, 5));
        expect(fn).toHaveBeenCalled();
        q('#c').clockpicker('remove');
        expect([Date3.get(el('#c')), el('#c').type, q('#c').val()]).toEqual([undefined, 'text', '07:05']);
    });

    it('closes after the minute with autoclose', () => {
        mount('<input id="c">');
        q('#c').clockpicker({ autoclose: true, donetext: 'Done' }).clockpicker('show');
        expect(document.querySelector('.date3__apply')).toBeNull();
        tick(14);
        expect(popup()).not.toBeNull();
        tick(30);
        expect([popup(), q('#c').val()]).toEqual([null, '14:30']);
    });

    it('writes once with autoclose: AM/PM and the hour wait for the minute', () => {
        mount('<input id="c">');
        const seen: string[] = [];
        q('#c').clockpicker({ autoclose: true, twelvehour: true }).on('change', function (this: HTMLInputElement) {
            seen.push(this.value);
        });
        q('#c').clockpicker('show');
        click('.date3__ampm');
        tick(9);
        expect([q('#c').val(), seen]).toEqual(['', []]);
        tick(30);
        expect([popup(), seen]).toEqual([null, ['09:30PM']]);
    });

    it('waits for the donetext button without autoclose', () => {
        mount('<input id="c">');
        q('#c').clockpicker({ donetext: 'Done' }).clockpicker('show');
        tick(14);
        tick(30);
        expect([q('#c').val(), el<HTMLElement>('.date3__apply').textContent]).toEqual(['', 'Done']);
        click('.date3__apply');
        expect([popup(), q('#c').val()]).toEqual([null, '14:30']);
    });

    it('seeds only the dial from the default: opening and closing writes nothing', () => {
        mount('<input id="c">');
        const fn = vi.fn();
        q('#c').clockpicker({ default: '10:30' }).on('change', fn);
        q('#c').clockpicker('show');
        expect(el<HTMLElement>('.date3__readout').textContent).toBe('10');
        q('#c').clockpicker('hide');
        expect([q('#c').val(), fn.mock.calls.length]).toEqual(['', 0]);
    });

    it('writes what the dial shows on Done, with the default button text', () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 4, 6, 10, 37));
        mount('<input id="c"><input id="d"><input id="e" value="06:00">');
        q('#c').clockpicker({ default: 'now' });
        q('#d').clockpicker({ default: '14:45', twelvehour: true });
        q('#e').clockpicker({ default: 'now' });
        const done = (id: string) => {
            q(id).clockpicker('show');
            expect(el<HTMLElement>('.date3__apply').textContent).toBe('Done');
            click('.date3__apply');
        };
        ['#c', '#d', '#e'].forEach(done);
        expect([q('#c').val(), inst('#c').getDate()?.getFullYear(), q('#d').val(), q('#e').val()]).toEqual(['10:37', 2000, '02:45PM', '06:00']);
    });

    it('keeps the default minutes when only the hour is turned', () => {
        mount('<input id="c">');
        q('#c').clockpicker({ default: '10:30' }).clockpicker('show');
        tick(14);
        click('.date3__apply');
        expect(q('#c').val()).toBe('14:30');
    });

    it('reads data attributes from a wrapper and opens from its addon', () => {
        mount('<div class="input-group clockpicker" data-autoclose="true" data-twelvehour="false"><input id="c"><span class="input-group-addon">x</span></div>');
        clockpicker('.clockpicker');
        click('.input-group-addon');
        tick(9);
        tick(15);
        expect([popup(), el('#c').value]).toEqual([null, '09:15']);
        clockpicker('.clockpicker', 'remove');
        expect(Date3.get(el('#c'))).toBeUndefined();
    });

    it('uses the clock UI from the date3-only ui option', () => {
        mount('<input id="c">');
        q('#c').clockpicker({ ui: 'clock' }).clockpicker('show');
        expect([inst('#c').options.timeUi, document.querySelectorAll('[role=spinbutton]').length]).toEqual(['clock', 2]);
    });

    it('ignores autoclose for a non-dial ui: Done stays and is the only write', () => {
        mount('<input id="c">');
        const fn = vi.fn();
        q('#c').clockpicker({ ui: 'lcd', autoclose: true }).on('change', fn).clockpicker('show');
        expect([inst('#c').options.timeUi, inst('#c').options.autoApply, el<HTMLElement>('.date3__apply').textContent]).toEqual(['lcd', false, 'Done']);
        key(el<HTMLElement>('[role=spinbutton][data-unit=hours]'), 'ArrowUp');
        key(el<HTMLElement>('[role=spinbutton][data-unit=minutes]'), 'ArrowUp');
        expect([q('#c').val(), fn.mock.calls.length, popup()]).toEqual(['', 0, expect.anything()]);
        click('.date3__apply');
        expect([q('#c').val(), fn.mock.calls.length, popup()]).toEqual(['01:01', 1, null]);
    });

    it('reads ui from a data attribute', () => {
        mount('<input id="c" data-ui="clock">');
        clockpicker('#c');
        expect(inst('#c').options.timeUi).toBe('clock');
    });
});
