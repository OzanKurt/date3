import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Date3 } from '../src';
import { click, key, make } from './helpers';

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 34));
});

afterEach(() => {
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

const unit = (name: string, root: ParentNode = document) => root.querySelector<HTMLElement>(`[role=spinbutton][data-unit=${name}]`)!;
const press = (name: string, ...keys: string[]) => keys.forEach((k) => key(unit(name), k));
const texts = () => [...document.querySelectorAll<HTMLElement>('[role=spinbutton]')].map((u) => u.textContent);
const wheel = (el: HTMLElement, deltaY: number) => {
    const e = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return e;
};

describe('clock time UI', () => {
    it('renders hours and minutes, and seconds when the format has them', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '09:05' });
        d.open();
        expect(texts()).toEqual(['09', '05']);
        expect([unit('hours').getAttribute('aria-label'), unit('hours').getAttribute('aria-valuemax'), unit('minutes').tabIndex]).toEqual(['Hours', '23', 0]);
        expect(document.querySelector<HTMLButtonElement>('.date3__clock-up')!.tabIndex).toBe(-1);
        expect(document.querySelector('.date3__clock-ampm')).toBeNull();
        d.close();
        const s = make({ mode: 'time', timeUi: 'clock', format: 'HH:mm:ss', value: '09:05:07' });
        s.open();
        expect(texts()).toEqual(['09', '05', '07']);
        expect(unit('seconds').getAttribute('aria-label')).toBe('Seconds');
    });

    it('wraps around in 24-hour formats', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '23:59' });
        d.open();
        press('hours', 'ArrowUp');
        expect(d.input.value).toBe('00:59');
        press('minutes', 'ArrowUp');
        expect(d.input.value).toBe('00:00');
        press('hours', 'ArrowDown');
        expect([d.input.value, document.activeElement]).toEqual(['23:00', unit('hours')]);
    });

    it('shows 01 to 12 and an AM/PM toggle in 12-hour formats', () => {
        const d = make({ mode: 'time', timeUi: 'clock', format: 'hh:mm A', value: '11:30 AM' });
        d.open();
        expect([unit('hours').getAttribute('aria-valuemin'), unit('hours').getAttribute('aria-valuemax'), unit('hours').getAttribute('aria-valuetext')]).toEqual(['1', '12', '11 AM']);
        press('hours', 'ArrowUp');
        expect([d.input.value, d.getDate()!.getHours()]).toEqual(['12:30 AM', 0]);
        press('hours', 'ArrowUp');
        expect(d.input.value).toBe('01:30 AM');
        click('.date3__clock-ampm');
        expect([d.input.value, d.getDate()!.getHours(), document.activeElement?.className]).toEqual(['01:30 PM', 13, 'date3__ampm date3__clock-ampm']);
        press('hours', 'Home');
        expect(d.input.value).toBe('01:30 PM');
        press('hours', 'End');
        expect([d.input.value, d.getDate()!.getHours()]).toEqual(['12:30 PM', 12]);
    });

    it('steps with PageUp/PageDown and jumps with Home/End', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '10:20' });
        d.open();
        press('minutes', 'PageUp');
        expect(d.input.value).toBe('10:30');
        press('minutes', 'PageDown', 'PageDown');
        expect(d.input.value).toBe('10:10');
        press('minutes', 'End');
        expect(d.input.value).toBe('10:59');
        press('minutes', 'Home');
        expect(d.input.value).toBe('10:00');
        press('hours', 'PageUp');
        expect(d.input.value).toBe('11:00');
        press('hours', 'End');
        expect(d.input.value).toBe('23:00');
    });

    it('takes typed digits like a native time input', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '10:20' });
        d.open();
        press('hours', '1');
        expect(d.input.value).toBe('01:20');
        press('hours', '5');
        expect(d.input.value).toBe('15:20');
        // 3 cannot start a two-digit hour: it is complete, and the next digit starts over.
        press('hours', '3', '2');
        expect(d.input.value).toBe('02:20');
        press('minutes', '4', '5');
        expect(d.input.value).toBe('02:45');
        press('minutes', '7');
        expect(d.input.value).toBe('02:07');
    });

    it('steps with the up and down buttons and the wheel', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '10:20' });
        d.open();
        click('.date3__clock-up[data-unit=minutes]');
        expect(d.input.value).toBe('10:21');
        click('.date3__clock-down[data-unit=hours]');
        expect(d.input.value).toBe('09:21');
        const e = wheel(unit('hours'), -100);
        expect([d.input.value, e.defaultPrevented]).toEqual(['10:21', true]);
        wheel(document.querySelector('.date3__clock-down[data-unit=minutes]')!, 100);
        expect(d.input.value).toBe('10:20');
    });

    it('steps minutes by minuteStep', () => {
        const d = make({ mode: 'time', timeUi: 'clock', minuteStep: 15, value: '10:00' });
        d.open();
        press('minutes', 'ArrowDown');
        expect(d.input.value).toBe('10:45');
        press('minutes', 'ArrowUp', 'ArrowUp');
        expect(d.input.value).toBe('10:15');
        press('minutes', 'PageUp');
        expect(d.input.value).toBe('10:30');
    });

    it('skips hours outside enabledHours and disables a unit with nothing enabled', () => {
        const d = make({ mode: 'time', timeUi: 'clock', enabledHours: [9, 10, 11], value: '11:00' });
        d.open();
        press('hours', 'ArrowUp');
        expect(d.input.value).toBe('09:00');
        press('hours', 'ArrowDown');
        expect(d.input.value).toBe('11:00');
        press('hours', 'Home');
        expect(d.input.value).toBe('09:00');
        d.close();
        const none = make({ mode: 'time', timeUi: 'clock', enabledHours: [] as number[], value: '11:00' });
        none.open();
        expect([unit('hours').getAttribute('aria-disabled'), document.querySelector<HTMLButtonElement>('.date3__clock-up[data-unit=hours]')!.disabled]).toEqual(['true', true]);
        press('hours', 'ArrowUp');
        expect(none.input.value).toBe('11:00');
    });

    it('respects min and max', () => {
        const d = make({ mode: 'time', timeUi: 'clock', min: '09:30', max: '17:15', value: '09:45' });
        d.open();
        press('minutes', 'Home');
        expect(d.input.value).toBe('09:30');
        // 08 and earlier are out of range: wraps to 17, whose minutes stop at 15.
        press('hours', 'ArrowDown');
        expect(d.input.value).toBe('17:15');
        press('minutes', 'ArrowUp');
        expect(d.input.value).toBe('17:00');
        press('hours', 'ArrowUp');
        expect(d.input.value).toBe('09:30');
    });

    it('drafts until Apply with autoApply off, and Enter applies', () => {
        const d = make({ mode: 'time', timeUi: 'clock', autoApply: false, value: '10:00' });
        const select = vi.fn();
        d.on('select', select);
        d.open();
        press('hours', 'ArrowUp');
        expect(select).toHaveBeenCalledTimes(1);
        expect([d.input.value, texts()]).toEqual(['10:00', ['11', '00']]);
        click('.date3__apply');
        expect([d.input.value, document.querySelector('.date3__popup')]).toEqual(['11:00', null]);
        d.open();
        press('minutes', 'ArrowUp', 'Enter');
        expect([d.input.value, document.querySelector('.date3__popup')]).toEqual(['11:01', null]);
    });

    it('keeps the date in datetime mode', () => {
        const d = make({ mode: 'datetime', timeUi: 'clock', value: '15.03.2026 10:00' });
        const change = vi.fn();
        d.on('change', change);
        d.open();
        press('hours', 'ArrowUp');
        expect([d.input.value, change.mock.calls.length]).toEqual(['15.03.2026 11:00', 1]);
    });

    it('sets the end of a datetime range', () => {
        const d = make({ mode: 'datetime-range', timeUi: 'clock', value: '01.03.2026 08:00 - 02.03.2026 17:30' });
        d.open();
        const ends = document.querySelectorAll<HTMLElement>('.date3__time');
        expect(ends).toHaveLength(2);
        key(unit('hours', ends[1]!), 'ArrowUp');
        expect(d.input.value).toBe('01.03.2026 08:00 - 02.03.2026 18:30');
        key(unit('minutes', document.querySelectorAll('.date3__time')[0]!), 'ArrowDown');
        // Each unit wraps on its own, like a native time input.
        expect(d.input.value).toBe('01.03.2026 08:59 - 02.03.2026 18:30');
    });

    it('draws seven-segment digits in the lcd UI and keeps the accessible value', () => {
        const d = make({ mode: 'time', timeUi: 'lcd', value: '01:08' });
        d.open();
        expect(document.querySelector('.date3__clock--lcd')).not.toBeNull();
        const lit = [...document.querySelectorAll('.date3__seg-digit')].map((digit) =>
            [...digit.querySelectorAll('.date3__seg.is-on')].map((s) => s.className.match(/date3__seg-(\w)/)![1]).join(''),
        );
        expect(lit).toEqual(['abcdef', 'bc', 'abcdef', 'abcdefg']);
        expect(document.querySelectorAll('.date3__seg-digit .date3__seg')).toHaveLength(28);
        expect([unit('hours').getAttribute('aria-valuenow'), unit('hours').getAttribute('aria-valuetext'), unit('hours').querySelector('.date3__seg-number')!.getAttribute('aria-hidden')]).toEqual(['1', '01', 'true']);
        press('hours', 'ArrowUp');
        expect([d.input.value, unit('hours').getAttribute('aria-valuenow')]).toEqual(['02:08', '2']);
    });

    it('accepts clock and lcd from data attributes', async () => {
        const input = document.createElement('input');
        input.dataset.date3 = 'time';
        input.dataset.date3TimeUi = 'lcd';
        document.body.append(input);
        const { fromDataset } = await import('../src/dataset');
        expect(fromDataset(input)).toEqual({ mode: 'time', timeUi: 'lcd' });
    });

    it('takes time-ui on <date3-input>', async () => {
        await import('../src/element');
        const host = document.createElement('date3-input');
        host.setAttribute('mode', 'time');
        host.setAttribute('time-ui', 'clock');
        document.body.append(host);
        expect(host.date3!.options.timeUi).toBe('clock');
        host.setAttribute('time-ui', 'lcd');
        expect(host.date3!.options.timeUi).toBe('lcd');
        host.removeAttribute('time-ui');
        expect(host.date3!.options.timeUi).toBe('digital');
        host.date3!.destroy();
    });

    it('runs no handler after close or destroy', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '10:00' });
        const select = vi.fn();
        d.on('select', select);
        d.open();
        const hours = unit('hours');
        const up = document.querySelector<HTMLButtonElement>('.date3__clock-up')!;
        d.close();
        key(hours, 'ArrowUp');
        wheel(hours, -100);
        up.click();
        d.open();
        const again = unit('hours');
        d.destroy();
        key(again, 'ArrowUp');
        expect([select.mock.calls.length, d.input.value]).toEqual([0, '10:00']);
    });
});

describe('clock time UI: review fixes', () => {
    it('never commits a value outside min and max when the hour changes with minuteStep', () => {
        const d = make({ mode: 'time', timeUi: 'clock', minuteStep: 15, min: '09:50', value: '10:00' });
        d.open();
        // 09 has no 15-minute step at or after 09:50: skipped, and 08 and earlier are below min.
        press('hours', 'ArrowDown');
        expect(d.input.value).toBe('23:00');
        press('hours', 'Home');
        expect(d.input.value).toBe('10:00');
        d.close();
        const e = make({ mode: 'time', timeUi: 'clock', minuteStep: 15, min: '09:20', max: '17:40', value: '10:00' });
        e.open();
        press('hours', 'ArrowDown');
        expect(e.input.value).toBe('09:30');
        press('hours', 'End');
        expect(e.input.value).toBe('17:30');
        press('minutes', 'End');
        expect(e.input.value).toBe('17:30');
    });

    it('adds up small wheel deltas and leaves Ctrl+wheel to the browser', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '10:20' });
        d.open();
        for (let i = 0; i < 20; i++) wheel(unit('minutes'), -4);
        expect(d.input.value).toBe('10:21');
        const zoom = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true });
        unit('minutes').dispatchEvent(zoom);
        expect([d.input.value, zoom.defaultPrevented]).toEqual(['10:21', false]);
        unit('minutes').dispatchEvent(new WheelEvent('wheel', { deltaY: 3, deltaMode: 1, bubbles: true, cancelable: true }));
        expect(d.input.value).toBe('10:20');
    });

    it('does not pull focus into the popup on a wheel step', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '10:20' });
        d.open();
        d.display!.focus();
        wheel(unit('hours'), -100);
        expect([d.input.value, document.activeElement]).toEqual(['11:20', d.display]);
    });

    it('types 12-hour values and disables a half with no enabled hour', () => {
        const d = make({ mode: 'time', timeUi: 'clock', format: 'hh:mm A', value: '03:00 PM' });
        d.open();
        press('hours', '1', '1');
        expect(d.input.value).toBe('11:00 PM');
        press('hours', '0', '5');
        expect(d.input.value).toBe('05:00 PM');
        press('hours', '1', '2');
        expect([d.input.value, d.getDate()!.getHours()]).toEqual(['12:00 PM', 12]);
        expect(document.querySelector('.date3__clock-ampm')!.getAttribute('aria-label')).toBe('PM, AM/PM');
        d.close();
        const e = make({ mode: 'time', timeUi: 'clock', format: 'hh:mm A', enabledHours: [9, 10, 11], value: '10:00 AM' });
        e.open();
        expect(document.querySelector<HTMLButtonElement>('.date3__clock-ampm')!.disabled).toBe(true);
    });

    it('steps past the hour a DST spring-forward skips', () => {
        const d = make({ mode: 'datetime', timeUi: 'clock', value: '29.03.2026 03:00' });
        d.open();
        press('hours', 'ArrowDown');
        expect(d.input.value).toBe('29.03.2026 01:00');
    });

    it('drops typed digits when focus leaves the unit, and leaves modified keys alone', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '10:20' });
        d.open();
        unit('hours').focus();
        press('hours', '1');
        unit('minutes').focus();
        unit('hours').focus();
        press('hours', '5');
        expect(d.input.value).toBe('05:20');
        const e = new KeyboardEvent('keydown', { key: 'ArrowUp', ctrlKey: true, bubbles: true, cancelable: true });
        unit('hours').dispatchEvent(e);
        expect([d.input.value, e.defaultPrevented]).toEqual(['05:20', false]);
    });

    it('updates units in place and keeps focus on the button or unit used', () => {
        const d = make({ mode: 'time', timeUi: 'lcd', value: '10:20' });
        d.open();
        const hours = unit('hours');
        hours.focus();
        press('hours', 'ArrowUp');
        expect([unit('hours'), document.activeElement, hours.getAttribute('aria-valuenow')]).toEqual([hours, hours, '11']);
        expect(hours.querySelectorAll('.date3__seg-digit')[1]!.querySelectorAll('.is-on')).toHaveLength(2);
        click('.date3__clock-up[data-unit=minutes]');
        expect([d.input.value, document.activeElement]).toEqual(['11:21', document.querySelector('.date3__clock-up[data-unit=minutes]')]);
    });

    it('shows an off-step minute as it is and steps onto the steps', () => {
        const d = make({ mode: 'time', timeUi: 'clock', minuteStep: 15, value: '10:07' });
        d.open();
        expect(unit('minutes').textContent).toBe('07');
        press('minutes', 'ArrowDown');
        expect(d.input.value).toBe('10:00');
        d.setDate('10:07');
        press('minutes', 'ArrowUp');
        expect(d.input.value).toBe('10:15');
    });
});

describe('clock time UI: re-review fixes', () => {
    it('keeps focus in the popup after a wheel step in datetime mode', () => {
        const d = make({ mode: 'datetime', timeUi: 'clock', value: '15.03.2026 10:00' });
        d.open();
        document.querySelector<HTMLElement>('[data-date="2026-03-15"]')!.focus();
        wheel(unit('hours'), -100);
        const active = document.activeElement as HTMLElement;
        expect([d.input.value, active.dataset.date, active.isConnected]).toEqual(['15.03.2026 11:00', '2026-03-15', true]);
    });

    it('keeps focus on the other end of a datetime range after a wheel step', () => {
        const d = make({ mode: 'datetime-range', timeUi: 'clock', value: '01.03.2026 08:00 - 02.03.2026 17:30' });
        d.open();
        const [start, endRoot] = document.querySelectorAll<HTMLElement>('.date3__time');
        unit('minutes', start).focus();
        wheel(unit('hours', endRoot), -100);
        expect(d.input.value).toBe('01.03.2026 08:00 - 02.03.2026 18:30');
        expect(document.activeElement).toBe(unit('minutes', document.querySelectorAll('.date3__time')[0]!));
    });

    it('snaps seconds into min after the minute steps down', () => {
        const d = make({ mode: 'time', timeUi: 'clock', format: 'HH:mm:ss', minuteStep: 15, min: '10:00:30', value: '11:07:00' });
        d.open();
        press('hours', 'ArrowDown');
        expect(d.input.value).toBe('10:00:30');
    });

    it('does not carry a partial wheel delta to another unit', () => {
        const d = make({ mode: 'time', timeUi: 'clock', value: '10:20' });
        d.open();
        wheel(unit('hours'), -40);
        wheel(unit('minutes'), -10);
        expect(d.input.value).toBe('10:20');
        wheel(unit('minutes'), -40);
        expect(d.input.value).toBe('10:21');
    });
});
